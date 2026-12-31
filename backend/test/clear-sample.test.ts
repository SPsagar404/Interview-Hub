import { afterAll, beforeAll, expect, it } from 'vitest';
import { seed } from '../seed/seed';
import { clearSample } from '../src/db/clear-sample';
import { fingerprint } from '../src/db/fingerprint';
import { testDatabase } from './database';

let db: Awaited<ReturnType<typeof testDatabase>>;
beforeAll(async () => {
  db = await testDatabase('clear_sample');
  await seed(db.prisma, new Date('2026-12-28T10:00:00Z'));
});
afterAll(() => db?.close());

it('deletes invented questions and keeps everything real', async () => {
  const { prisma } = db;
  const [reported, saved] = await prisma.question.findMany({ take: 2, orderBy: { id: 'asc' } });
  const company = await prisma.company.findFirstOrThrow({ where: { id: { notIn: [reported!.companyId!, saved!.companyId!] }, coverageScore: { gt: 0 } } });
  // A real report of a sample question, a saved one, and a question that was never sample data.
  await prisma.questionSource.create({ data: { questionId: reported!.id, sourceKind: 'CONTRIBUTED', reportedAt: new Date() } });
  const user = await prisma.user.create({ data: { email: 'real@example.com', handle: 'real_user' } });
  await prisma.savedQuestion.create({ data: { userId: user.id, questionId: saved!.id } });
  const mine = await prisma.question.create({ data: { body: 'A real one?', fingerprint: fingerprint(company.id, 'A real one?'), companyId: company.id, status: 'LIVE', sources: { create: { sourceKind: 'CONTRIBUTED', reportedAt: new Date() } } } });

  expect(await clearSample(prisma)).toMatchObject({ questions: 378, answers: 40, kept: 2 });
  expect((await prisma.question.findMany({ select: { id: true } })).map((q) => q.id).sort()).toEqual([reported!.id, saved!.id, mine.id].sort());
  expect([await prisma.user.count(), await prisma.company.count(), await prisma.role.count(), await prisma.category.count()]).toEqual([1, 40, 13, 21]);
  expect((await prisma.company.findUniqueOrThrow({ where: { id: company.id } })).coverageScore).toBe(1);
  expect((await prisma.company.aggregate({ _sum: { coverageScore: true } }))._sum.coverageScore).toBe(3);
  expect(await clearSample(prisma)).toMatchObject({ questions: 0, kept: 2 });
});
