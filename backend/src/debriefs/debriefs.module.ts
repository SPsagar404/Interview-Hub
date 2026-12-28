import {
  Body, ConflictException, Controller, ForbiddenException, Get, HttpException, HttpStatus, Module, Post, UnprocessableEntityException, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import { CurrentUser, SignedInGuard } from '../auth/auth.guards';
import { LimiterService } from '../auth/limiter.service';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { PrismaService } from '../prisma/prisma.service';
import { QuestionsModule } from '../questions/questions.module';
import { QuestionsService, toMonth } from '../questions/questions.service';
import { CreateDebriefDto, MyDebriefDto } from './debriefs.dto';

const DAY = 86_400_000;
const PER_DAY = 10;
const MAX_AGE_YEARS = 5;

@ApiTags('debriefs') @ApiBearerAuth()
@UseGuards(SignedInGuard)
@Controller()
export class DebriefsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questions: QuestionsService,
    private readonly limiter: LimiterService,
  ) {}

  @Post('debriefs')
  @ApiCreatedResponse({ type: MyDebriefDto })
  async create(@CurrentUser() user: User, @Body() body: CreateDebriefDto): Promise<MyDebriefDto> {
    if (!user.emailVerifiedAt) throw new ForbiddenException('Confirm your email before you submit a debrief.');
    // Half a day of slack: a new month starts in India before it does in UTC.
    const latest = toMonth(new Date(Date.now() + DAY / 2))!;
    if (body.askedMonth > latest) throw new UnprocessableEntityException('That month has not happened yet.');
    if (Number(body.askedMonth.slice(0, 4)) < Number(latest.slice(0, 4)) - MAX_AGE_YEARS)
      throw new UnprocessableEntityException('That interview is too old to help anyone now.');

    const { id: contributorId, suspended } = await this.prisma.contributor.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
    if (suspended) throw new ForbiddenException('This account cannot submit debriefs.');
    if (!(await this.limiter.allow('debrief', contributorId, PER_DAY, DAY)))
      throw new HttpException('Too many attempts. You can send 10 debriefs a day.', HttpStatus.TOO_MANY_REQUESTS);

    const { notes, askedMonth, trackId, ...rest } = body;
    const debrief = await this.prisma.$transaction(async (tx) => {
      if (trackId) {
        const { count } = await tx.interviewTrack.updateMany({ where: { id: trackId, userId: user.id, debriefedAt: null }, data: { debriefedAt: new Date() } });
        if (!count) throw new ConflictException('You already sent a debrief for this interview.');
      }
      return tx.debrief.create({ data: { ...rest, trackId, rawBody: notes ?? '', askedMonth: new Date(`${askedMonth}-01T00:00:00Z`), userId: user.id } });
    });
    return this.toDto(debrief, []);
  }

  @Get('me/contributions')
  @ApiOkResponse({ type: [MyDebriefDto] })
  async mine(@CurrentUser() user: User): Promise<MyDebriefDto[]> {
    const debriefs = await this.prisma.debrief.findMany({
      where: { userId: user.id }, orderBy: { submittedAt: 'desc' }, take: 200, include: { contributions: { select: { questionId: true } } },
    });
    const ids = debriefs.flatMap((d) => d.contributions.flatMap((c) => c.questionId ?? []));
    const published = ids.length ? await this.questions.list({ id: { in: ids }, status: { in: PUBLIC_STATUSES } }, ids.length) : [];
    const byId = new Map(published.map((q) => [q.id, q]));
    return debriefs.map((d) => this.toDto(d, d.contributions.flatMap((c) => byId.get(c.questionId ?? '') ?? [])));
  }

  private toDto(
    d: { id: string; companyName: string; roleTitle: string; roundType: MyDebriefDto['roundType']; askedMonth: Date; state: string; rejectReason: string | null; submittedAt: Date; questions: string[] },
    published: MyDebriefDto['published'],
  ): MyDebriefDto {
    return {
      id: d.id, companyName: d.companyName, roleTitle: d.roleTitle, roundType: d.roundType, askedMonth: toMonth(d.askedMonth)!, state: d.state,
      rejectReason: d.rejectReason, submittedAt: d.submittedAt.toISOString(), questionCount: d.questions.length, published,
    };
  }
}

@Module({ imports: [QuestionsModule], controllers: [DebriefsController] })
export class DebriefsModule {}
