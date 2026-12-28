import { Controller, Get, HttpCode, Module, Post, Res, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { QuestionStatus, type User } from '@prisma/client';
import type { Response } from 'express';
import { DoneDto } from '../auth/auth.dto';
import { AdminGuard, CurrentUser } from '../auth/auth.guards';
import { loadConfig } from '../common/config';
import { PUBLIC_STATUSES, THRESHOLDS } from '../common/thresholds';
import { SLA_MS } from '../moderation/moderation.service';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsDto } from './admin.dto';
import { DOCS_COOKIE, DOCS_PATH } from './docs';
import { CatalogController, PeopleController } from './manage.controller';
import { QuestionsModule } from '../questions/questions.module';

const DAY = 86_400_000;
const WEEKS = 12;
const DOCS_MS = 30 * 60_000;

@ApiTags('admin') @ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  @Get('analytics') @ApiOkResponse({ type: AnalyticsDto })
  async analytics(): Promise<AnalyticsDto> {
    const now = Date.now();
    const month = { gte: new Date(now - 30 * DAY) };
    const p = this.prisma;
    const [statuses, verified, waiting, overdue, decided, accounts, newAccounts30, trackedInterviews, saves, recent, nearly] = await Promise.all([
      p.question.groupBy({ by: ['status'], _count: true }),
      p.question.count({ where: { status: { in: PUBLIC_STATUSES }, verificationTier: 'VERIFIED' } }),
      p.debrief.count({ where: { state: 'pending' } }),
      p.debrief.count({ where: { state: 'pending', submittedAt: { lt: new Date(now - SLA_MS) } } }),
      p.debrief.findMany({ where: { decidedAt: month }, select: { state: true, submittedAt: true, decidedAt: true } }),
      p.user.count(), p.user.count({ where: { createdAt: month } }),
      p.interviewTrack.count(), p.savedQuestion.count(),
      p.debrief.findMany({ where: { submittedAt: { gte: new Date(now - WEEKS * 7 * DAY) } }, select: { submittedAt: true } }),
      p.company.findMany({
        where: { coverageScore: { gte: THRESHOLDS.company - 2, lt: THRESHOLDS.company } }, select: { name: true, coverageScore: true },
        orderBy: [{ coverageScore: 'desc' }, { name: 'asc' }], take: 20,
      }),
    ]);
    const count = (s: QuestionStatus) => statuses.find((r) => r.status === s)?._count ?? 0;
    const hours = decided.map((d) => (d.decidedAt!.getTime() - d.submittedAt.getTime()) / 3_600_000).sort((a, b) => a - b);
    const middle = hours.length ? (hours[Math.floor((hours.length - 1) / 2)]! + hours[Math.ceil((hours.length - 1) / 2)]!) / 2 : null;
    const weeks = Array.from({ length: WEEKS }, (_, i) => ({ from: new Date(now - (WEEKS - i) * 7 * DAY + DAY).toISOString().slice(0, 10), debriefs: 0 }));
    for (const { submittedAt } of recent) weeks[WEEKS - 1 - Math.min(WEEKS - 1, Math.max(0, Math.floor((now - submittedAt.getTime()) / (7 * DAY))))]!.debriefs++;
    return {
      live: count('LIVE'), archived: count('ARCHIVED'), hidden: count('HELD'), verified, waiting, overdue,
      accepted30: decided.filter((d) => d.state === 'accepted').length, rejected30: decided.filter((d) => d.state === 'rejected').length,
      medianHours: middle === null ? null : Math.round(middle * 10) / 10, accounts, newAccounts30, trackedInterviews, saves, weeks,
      companyMinimum: THRESHOLDS.company, nearly: nearly.map((c) => ({ name: c.name, questions: c.coverageScore })),
    };
  }

  /** A browser cannot send the access token when it opens a page, so the API docs get a short cookie of their own. */
  @Post('docs-session') @HttpCode(200) @ApiOkResponse({ type: DoneDto })
  async docs(@CurrentUser() user: User, @Res({ passthrough: true }) res: Response): Promise<DoneDto> {
    const token = await this.jwt.signAsync({}, { subject: user.id, audience: 'docs', expiresIn: DOCS_MS / 1000 });
    res.cookie(DOCS_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: loadConfig().secureCookies, path: DOCS_PATH, maxAge: DOCS_MS });
    return { ok: true };
  }
}

@Module({ imports: [QuestionsModule], controllers: [AdminController, CatalogController, PeopleController] })
export class AdminModule {}
