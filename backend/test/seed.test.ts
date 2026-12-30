import { afterAll, beforeAll, expect, it } from 'vitest';
import { APPROACH_NOTES } from '../seed/bank';
import { TOPICS } from '../seed/topics';
import { SAMPLE_SOURCE_URL, seed, seedTopics } from '../seed/seed';
import { testDatabase } from './database';

const now = new Date('2026-12-28T10:00:00Z');
let db: Awaited<ReturnType<typeof testDatabase>>;
beforeAll(async () => {
  db = await testDatabase('seed');
  await seed(db.prisma, now);
});
afterAll(() => db?.close());

it('has the volumes the brief asks for', async () => {
  const { prisma } = db;
  expect(await prisma.company.count()).toBe(40);
  expect(await prisma.role.count()).toBe(13);
  expect(await prisma.category.count()).toBe(21);
  expect(await prisma.question.count()).toBe(380);
  expect(await prisma.question.count({ where: { verificationTier: 'VERIFIED' } })).toBe(95);
  const rounds = await prisma.question.groupBy({ by: ['roundType'] });
  expect(rounds.map((r) => r.roundType)).not.toContain('UNKNOWN');
  expect(rounds).toHaveLength(7);
});

it('spreads asked months over 18 months and archives stale questions', async () => {
  const months = await db.prisma.question.groupBy({ by: ['askedMonth'], orderBy: { askedMonth: 'asc' } });
  expect(months).toHaveLength(18);
  expect(months[0]!.askedMonth).toEqual(new Date('2025-07-01'));
  expect(months[17]!.askedMonth).toEqual(new Date('2026-12-01'));
  expect(await db.prisma.question.count({ where: { status: 'ARCHIVED' } })).toBeGreaterThan(5);
});

it('puts pages on both sides of every threshold', async () => {
  const { prisma } = db;
  const sizes = async (by: 'companyId' | 'categoryId') =>
    (await prisma.question.groupBy({ by: [by], _count: true })).map((g) => g._count);
  const roleSizes = (await prisma.questionRole.groupBy({ by: ['roleId'], _count: true })).map((g) => g._count);
  const compound = (await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int n FROM "QuestionRole" r JOIN "Question" q ON q.id = r."questionId" GROUP BY q."companyId", r."roleId"`).map((g) => g.n);
  const split = (list: number[], min: number) => [list.filter((n) => n >= min).length, list.filter((n) => n < min).length];

  expect(split(await sizes('companyId'), 5)).toEqual([32, 8]);
  expect(split(roleSizes, 20)).toEqual([13, 0]);
  const [topics, thinTopics] = split(await sizes('categoryId'), 15);
  expect(topics).toBeGreaterThanOrEqual(8);
  expect(thinTopics).toBeGreaterThan(0);
  const [pages, thinPages] = split(compound, 5);
  expect(pages).toBeGreaterThanOrEqual(5);
  expect(thinPages).toBeGreaterThan(0);
});

it('keeps derived fields consistent', async () => {
  const { prisma } = db;
  const questions = await prisma.question.findMany({ include: { sources: true } });
  for (const q of questions) {
    expect(q.sources).toHaveLength(q.timesReported);
    for (const s of q.sources) {
      expect(s.sourceUrl).toBe(SAMPLE_SOURCE_URL);
      expect(s.reportedAt.getTime()).toBeLessThanOrEqual(now.getTime());
      expect(s.reportedAt.getTime()).toBeGreaterThanOrEqual(q.askedMonth!.getTime());
    }
  }
  for (const c of await prisma.company.findMany({ include: { _count: { select: { questions: true } } } }))
    expect(c.coverageScore).toBe(c._count.questions);
  const week = new Date(now.getTime() - 7 * 86_400_000);
  expect(await prisma.question.count({ where: { sources: { some: { reportedAt: { gte: week } } } } })).toBeGreaterThanOrEqual(3);
});

it('has approach notes of 80 to 150 words', async () => {
  expect(await db.prisma.approachNote.count()).toBeGreaterThan(0);
  for (const note of Object.values(APPROACH_NOTES)) {
    const words = note.split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(80);
    expect(words).toBeLessThanOrEqual(150);
  }
});

it('gives every topic question a full answer with code, and can be added twice', async () => {
  for (const { slug, questions } of TOPICS) {
    expect(questions.length, slug).toBeGreaterThanOrEqual(8);
    for (const { body, answer } of questions) {
      expect(answer.length, body).toBeGreaterThan(400);
      expect(answer.match(/^```\w+$/gm)?.length, body).toBeGreaterThan(0);
      expect(answer.match(/^```/gm)!.length % 2, body).toBe(0);
    }
  }
  const count = async () => [await db.prisma.question.count(), await db.prisma.questionSource.count(), await db.prisma.answer.count()];
  const before = await count();
  await seedTopics(db.prisma, now);
  expect(await count()).toEqual(before);
});

it('adds topics where a role was made in the admin area, with an id of its own', async () => {
  const other = await testDatabase('seed_topics');
  try {
    await seed(other.prisma, now);
    await other.prisma.$executeRaw`UPDATE "Role" SET id = 'made-by-an-admin' WHERE slug = 'software-engineer'`;
    const java = { category: { slug: 'java' } };
    await other.prisma.questionRole.deleteMany({ where: { question: java } });
    await other.prisma.questionSource.deleteMany({ where: { question: java } });
    await other.prisma.question.deleteMany({ where: java });
    await seedTopics(other.prisma, now);
    expect(await other.prisma.questionRole.count({ where: { roleId: 'made-by-an-admin', question: java } })).toBe(16);
  } finally {
    await other.close();
  }
});
