import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma, QuestionStatus, type User } from '@prisma/client';
import { SiteService } from '../common/site.service';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { ARCHIVE_FLOOR, freshnessScore } from '../db/freshness';
import { PrismaService } from '../prisma/prisma.service';
import { IngestService } from '../questions/ingest.service';
import { QuestionsService } from '../questions/questions.service';
import type { HiddenQuestionDto, VisibilityDto } from './moderation.dto';

/** Hides a question and brings it back. Nothing is deleted: rule 7. */
@Injectable()
export class VisibilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ingest: IngestService,
    private readonly questions: QuestionsService,
    private readonly site: SiteService,
  ) {}

  async hidden(): Promise<HiddenQuestionDto[]> {
    const questions = await this.questions.list({ status: QuestionStatus.HELD }, 200);
    const actions = await this.prisma.questionAction.findMany({
      where: { questionId: { in: questions.map((q) => q.id) }, action: 'hide' }, orderBy: { createdAt: 'desc' }, distinct: ['questionId'],
    });
    const byId = new Map(actions.map((a) => [a.questionId, a]));
    return questions
      .map((question) => ({ question, reason: byId.get(question.id)?.reason ?? null, hiddenAt: byId.get(question.id)?.createdAt.toISOString() ?? null }))
      .sort((a, b) => (b.hiddenAt ?? '').localeCompare(a.hiddenAt ?? ''));
  }

  hide(id: string, moderator: User, reason: string): Promise<VisibilityDto> {
    return this.change(id, moderator, 'hide', reason);
  }

  restore(id: string, moderator: User): Promise<VisibilityDto> {
    return this.change(id, moderator, 'restore', null);
  }

  private async change(id: string, moderator: User, action: 'hide' | 'restore', reason: string | null): Promise<VisibilityDto> {
    await this.prisma.$transaction(async (tx) => {
      const q = await tx.question.findUnique({ where: { id }, select: { companyId: true, roundType: true, askedMonth: true } });
      if (!q) throw new NotFoundException('Question not found');
      if (q.companyId) await this.ingest.lockCompany(q.companyId, tx);
      const freshness = q.askedMonth ? freshnessScore(q.roundType, q.askedMonth, new Date()) : 1;
      const change: Prisma.QuestionUpdateManyArgs = action === 'hide'
        ? { where: { id, status: { in: PUBLIC_STATUSES } }, data: { status: QuestionStatus.HELD } }
        // It kept ageing while hidden, so it may come back as archived.
        : { where: { id, status: QuestionStatus.HELD }, data: { freshnessScore: freshness, status: freshness < ARCHIVE_FLOOR ? QuestionStatus.ARCHIVED : QuestionStatus.LIVE } };
      const { count } = await tx.question.updateMany(change);
      if (!count) throw new ConflictException(action === 'hide' ? 'This question is already hidden.' : 'This question is not hidden.');
      await tx.questionAction.create({ data: { questionId: id, moderatorId: moderator.id, action, reason } });
      if (q.companyId) await this.ingest.refreshCompany(q.companyId, tx);
    });
    return { siteUpdated: await this.site.refresh() };
  }
}
