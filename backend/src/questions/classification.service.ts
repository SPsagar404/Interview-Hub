import { Injectable } from '@nestjs/common';
import { AiPolicy, Prisma, RoundType } from '@prisma/client';
import { freshnessScore } from '../db/freshness';
import { PrismaService } from '../prisma/prisma.service';

/** Everything a classifier may say about a question. There is no field for its text: rule 2. */
export interface Labels {
  categoryId?: string | null;
  roundType?: RoundType;
  aiPolicy?: AiPolicy;
  tags?: string[];
  /** Set when software chose the labels, 0 to 1. */
  confidence?: number;
}

/**
 * Sorts questions. Moderators choose the labels today, and a model may suggest them later through this same method.
 * It updates existing rows only, copies the allowed fields by name, and never reads or writes the question's text.
 */
@Injectable()
export class ClassificationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Fills blanks only, so it never overrules a label that is already there. */
  async classify(questionId: string, labels: Labels, db: Prisma.TransactionClient = this.prisma, now = new Date()): Promise<void> {
    const q = await db.question.findUniqueOrThrow({
      where: { id: questionId }, select: { categoryId: true, roundType: true, aiPolicy: true, tags: true, askedMonth: true },
    });
    const data: Pick<Prisma.QuestionUncheckedUpdateInput, 'categoryId' | 'roundType' | 'aiPolicy' | 'tags' | 'classifierConfidence' | 'freshnessScore'> = {};
    if (!q.categoryId && labels.categoryId) data.categoryId = labels.categoryId;
    if (q.aiPolicy === AiPolicy.UNKNOWN && labels.aiPolicy) data.aiPolicy = labels.aiPolicy;
    if (!q.tags.length && labels.tags?.length) data.tags = labels.tags;
    if (q.roundType === RoundType.UNKNOWN && labels.roundType && labels.roundType !== RoundType.UNKNOWN) {
      data.roundType = labels.roundType;
      if (q.askedMonth) data.freshnessScore = freshnessScore(labels.roundType, q.askedMonth, now);
    }
    if (!Object.keys(data).length) return;
    if (labels.confidence !== undefined) data.classifierConfidence = labels.confidence;
    await db.question.update({ where: { id: questionId }, data });
  }
}
