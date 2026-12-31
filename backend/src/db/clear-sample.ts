import type { PrismaClient } from '@prisma/client';
import { fingerprint } from './fingerprint';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { SAMPLE_SOURCE_URL } from './sample';

/**
 * Deletes the invented questions for good. Rule 7 protects reports, and these were never reports.
 * A question stays if anything real is attached to it: another source, a debrief, a save or a moderator's action.
 * Companies, roles and topics stay too. They are lists to choose from, not claims about an interview.
 */
export async function clearSample(prisma: PrismaClient): Promise<{ questions: number; answers: number; kept: number }> {
  return prisma.$transaction(async (tx) => {
    const sample = { sources: { some: { sourceUrl: SAMPLE_SOURCE_URL } } };
    const all = await tx.question.findMany({ where: sample, select: { id: true, body: true, companyId: true, sources: { select: { sourceUrl: true } } } });
    const ids = all.map((q) => q.id);
    const inUse = new Set([
      ...(await tx.contribution.findMany({ where: { questionId: { in: ids } }, select: { questionId: true } })).map((r) => r.questionId!),
      ...(await tx.savedQuestion.findMany({ where: { questionId: { in: ids } }, select: { questionId: true } })).map((r) => r.questionId),
      ...(await tx.questionAction.findMany({ where: { questionId: { in: ids } }, select: { questionId: true } })).map((r) => r.questionId),
      ...(await tx.question.findMany({ where: { mergedIntoId: { in: ids } }, select: { mergedIntoId: true } })).map((r) => r.mergedIntoId!),
    ]);
    const gone = all.filter((q) => !inUse.has(q.id) && q.sources.every((s) => s.sourceUrl === SAMPLE_SOURCE_URL));
    const questionId = { in: gone.map((q) => q.id) };
    await tx.approachNote.deleteMany({ where: { questionId } });
    await tx.questionRole.deleteMany({ where: { questionId } });
    await tx.questionSource.deleteMany({ where: { questionId } });
    const { count: questions } = await tx.question.deleteMany({ where: { id: questionId } });

    for (const id of new Set(gone.flatMap((q) => q.companyId ?? []))) {
      const where = { companyId: id, status: { in: PUBLIC_STATUSES } };
      const latest = await tx.questionSource.aggregate({ where: { question: where }, _max: { reportedAt: true } });
      await tx.company.update({ where: { id }, data: { coverageScore: await tx.question.count({ where }), lastReportedAt: latest._max.reportedAt } });
    }

    // An answer goes with its last question, unless a person has checked it.
    const left = new Set((await tx.question.findMany({ select: { body: true } })).map((q) => fingerprint(null, q.body)));
    const keys = [...new Set(gone.map((q) => fingerprint(null, q.body)))].filter((k) => !left.has(k));
    const { count: answers } = await tx.answer.deleteMany({ where: { key: { in: keys }, reviewedBy: null } });
    return { questions, answers, kept: all.length - questions };
  }, { timeout: 60_000 });
}
