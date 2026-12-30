import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { fingerprint } from '../db/fingerprint';
import { PrismaService } from '../prisma/prisma.service';

/** The same wording has the same answer at every company, so the company is left out of the key. */
export const answerKey = (questionBody: string) => fingerprint(null, questionBody);

export interface FoundAnswer { body: string; reviewed: boolean }

/** Full answers are ours, not the candidate's, so they can be written and rewritten. The question cannot: rule 2. */
@Injectable()
export class AnswersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Keyed by `answerKey`. */
  async find(questionBodies: string[], db: Prisma.TransactionClient = this.prisma): Promise<Map<string, FoundAnswer>> {
    const rows = await db.answer.findMany({ where: { key: { in: [...new Set(questionBodies.map(answerKey))] } } });
    return new Map(rows.map((r) => [r.key, { body: r.body, reviewed: r.reviewedBy !== null }]));
  }

  async save(questionBody: string, body: string | null, moderatorId: string, db: Prisma.TransactionClient): Promise<void> {
    const key = answerKey(questionBody);
    if (body === null) {
      await db.answer.deleteMany({ where: { key } });
      return;
    }
    const data = { body, reviewedBy: moderatorId, reviewedAt: new Date(), updatedAt: new Date() };
    await db.answer.upsert({ where: { key }, create: { key, ...data }, update: data });
  }

  /** After a merge the kept wording uses the other one's answer, if it has none of its own. */
  async carryOver(fromBody: string, intoBody: string, db: Prisma.TransactionClient): Promise<void> {
    const from = await db.answer.findUnique({ where: { key: answerKey(fromBody) } });
    if (from) await db.answer.createMany({ data: [{ ...from, key: answerKey(intoBody) }], skipDuplicates: true });
  }
}
