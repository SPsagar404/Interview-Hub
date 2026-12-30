import { readFileSync } from 'node:fs';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seed } from '../seed/seed';
import { answerKey } from '../src/questions/answers.service';
import { AppModule } from '../src/app.module';
import { configure, openApiDocument } from '../src/app.setup';
import { loadConfig } from '../src/common/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { IngestService } from '../src/questions/ingest.service';
import { testDatabase } from './database';

const KEY = 'test-internal-key-0123456789';
let db: Awaited<ReturnType<typeof testDatabase>>;
let app: NestExpressApplication;

const get = (path: string) => request(app.getHttpServer()).get(`/api${path}`).set('x-internal-key', KEY);
const ok = async (path: string) => (await get(path).expect(200)).body;

beforeAll(async () => {
  process.env.INTERNAL_API_KEY = KEY;
  process.env.RATE_LIMIT_PER_MINUTE = '5';
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
  db = await testDatabase('api');
  await seed(db.prisma);
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(db.prisma).compile();
  app = configure(module.createNestApplication<NestExpressApplication>(), loadConfig());
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await db?.close();
});

/** Finds scopes on both sides of a threshold straight from the database. */
async function split(by: 'companyId' | 'categoryId', minimum: number) {
  const groups = await db.prisma.question.groupBy({ by: [by], where: { status: { in: ['LIVE', 'ARCHIVED'] } }, _count: true });
  return { above: groups.filter((g) => g._count >= minimum).map((g) => g[by]!), below: groups.filter((g) => g._count < minimum).map((g) => g[by]!) };
}

describe('rule 5: a page below its threshold is a 404', () => {
  it('companies need 5', async () => {
    const { above, below } = await split('companyId', 5);
    const slug = async (id: string) => (await db.prisma.company.findUniqueOrThrow({ where: { id } })).slug;
    expect(below.length).toBeGreaterThan(0);
    for (const id of below) await get(`/companies/${await slug(id)}`).expect(404);
    for (const id of above.slice(0, 5)) await get(`/companies/${await slug(id)}`).expect(200);
    expect(await ok('/companies')).toHaveLength(above.length);
  });

  it('company + role needs 5', async () => {
    const company = await db.prisma.company.findUniqueOrThrow({ where: { slug: 'razorpay' } });
    const groups = await db.prisma.questionRole.groupBy({ by: ['roleId'], where: { question: { companyId: company.id } }, _count: true });
    expect(new Set(groups.map((g) => g._count >= 5)).size).toBe(2);
    for (const g of groups) {
      const role = await db.prisma.role.findUniqueOrThrow({ where: { id: g.roleId } });
      await get(`/companies/razorpay/roles/${role.slug}`).expect(g._count >= 5 ? 200 : 404);
    }
  });

  it('topics need 15', async () => {
    const { above, below } = await split('categoryId', 15);
    const slug = async (id: string) => (await db.prisma.category.findUniqueOrThrow({ where: { id } })).slug;
    expect(below.length).toBeGreaterThan(0);
    for (const id of below) await get(`/categories/${await slug(id)}`).expect(404);
    await get(`/categories/${await slug(above[0]!)}`).expect(200);
  });

  it('roles need 20, and 19 is not enough', async () => {
    const role = await db.prisma.role.create({ data: { slug: 'thin-role', family: 'Test', title: 'Thin role' } });
    const add = (n: number) => db.prisma.question.create({ data: { body: `Thin ${n}`, fingerprint: `thin-${n}`, roles: { create: { roleId: role.id } } } });
    for (let n = 1; n <= 19; n++) await add(n);
    await get('/roles/thin-role').expect(404);
    expect((await ok('/roles')).map((r: { slug: string }) => r.slug)).not.toContain('thin-role');
    await add(20);
    await get('/roles/thin-role').expect(200);
    await db.prisma.questionRole.deleteMany({ where: { roleId: role.id } });
    await db.prisma.question.deleteMany({ where: { fingerprint: { startsWith: 'thin-' } } });
  });

  it('the sitemap lists only pages that exist', async () => {
    const paths: string[] = (await ok('/sitemap')).map((e: { path: string }) => e.path);
    const api = (p: string) =>
      p.replace(/^\/company\/([^/]+)\/(.+)$/, '/companies/$1/roles/$2').replace(/^\/company\//, '/companies/')
        .replace(/^\/role\//, '/roles/').replace(/^\/topic\//, '/categories/').replace(/^\/question\//, '/questions/');
    const pages = paths.filter((p) => !p.startsWith('/question/'));
    expect(pages.length).toBeGreaterThan(40);
    expect(paths.length - pages.length).toBe(380);
    const all = [...pages, ...paths.slice(-3)];
    for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map((p) => get(api(p)).expect(200)));
    expect(paths).not.toContain('/company/porter');
  });
});

describe('questions', () => {
  it('always carry month, tier and round', async () => {
    const { items, total } = await ok('/questions?pageSize=50');
    expect(total).toBeGreaterThan(200);
    for (const q of items) {
      expect(q.askedMonth).toMatch(/^\d{4}-\d{2}$/);
      expect(q.verificationTier).toBeTruthy();
      expect(q.roundType).toBeTruthy();
    }
  });

  it('filters combine', async () => {
    const { items } = await ok('/questions?company=razorpay&round=SYSTEM_DESIGN');
    expect(items.length).toBeGreaterThan(0);
    for (const q of items) expect([q.company.slug, q.roundType]).toEqual(['razorpay', 'SYSTEM_DESIGN']);
    const since = await ok('/questions?since=2026-06&tier=VERIFIED');
    for (const q of since.items) {
      expect(q.askedMonth >= '2026-06').toBe(true);
      expect(q.verificationTier).toBe('VERIFIED');
    }
  });

  it('search narrows with each word, and treats % as text', async () => {
    const one = await ok('/questions?q=design');
    const two = await ok('/questions?q=design%20phonepe');
    expect(two.total).toBeGreaterThan(0);
    expect(two.total).toBeLessThan(one.total);
    for (const q of two.items) expect(q.company.name).toBe('PhonePe');
    expect((await ok('/questions?q=%25%25')).total).toBe(0);
  });

  it('understands the role names people type', async () => {
    type Found = { total: number; matchedRoles: { slug: string }[]; items: { body: string; company: { slug: string }; roles: { slug: string }[] }[] };
    const find = (q: string): Promise<Found> => ok(`/questions?pageSize=50&q=${encodeURIComponent(q)}`);
    for (const [typed, slug] of [['sde', 'software-engineer'], ['SDE-2', 'software-engineer'], ['data science', 'data-scientist'], ['ai engineer', 'ai-engineer'], ['AI', 'ai-engineer'], ['full stack developers', 'full-stack-engineer'], ['backend dev', 'backend-engineer']] as const) {
      const { total, matchedRoles, items } = await find(typed);
      expect(matchedRoles.map((r) => r.slug), typed).toEqual([slug]);
      expect(total, typed).toBeGreaterThan(15);
      for (const i of items) expect(i.roles.some((r) => r.slug === slug) || i.body.toLowerCase().includes(typed.toLowerCase()), `${typed}: ${i.body}`).toBe(true);
    }
    const narrow = await find('sde razorpay');
    expect(narrow.total).toBeGreaterThan(0);
    for (const i of narrow.items) expect(i.company.slug).toBe('razorpay');
    expect((await find('design')).matchedRoles).toEqual([]);
  });

  it('one question appears under each of its roles', async () => {
    const q = await db.prisma.question.findFirstOrThrow({ where: { status: 'LIVE', roles: { some: { role: { slug: 'backend-engineer' } } } } });
    expect((await ok(`/questions/${q.id}`)).roles.map((r: { slug: string }) => r.slug)).toEqual(['backend-engineer', 'software-engineer']);
    for (const role of ['backend-engineer', 'software-engineer'])
      expect((await ok(`/questions?role=${role}&pageSize=50&q=${encodeURIComponent(q.body.slice(0, 90))}`)).items.map((i: { id: string }) => i.id), role).toContain(q.id);
  });

  it('archived questions leave default results but keep their page', async () => {
    const { items } = await ok('/questions?archived=true');
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].archived).toBe(true);
    expect((await ok(`/questions/${items[0].id}`)).archived).toBe(true);
  });

  it('held and removed questions are not public', async () => {
    for (const status of ['HELD', 'REMOVED'] as const) {
      const q = await db.prisma.question.create({ data: { body: `Hidden ${status}`, fingerprint: status, status } });
      await get(`/questions/${q.id}`).expect(404);
      expect((await ok(`/questions?q=Hidden`)).total).toBe(0);
    }
  });

  it('rejects bad input', async () => {
    for (const bad of ['round=NOPE', 'since=yesterday', 'page=0', 'pageSize=500', 'company=../x']) await get(`/questions?${bad}`).expect(400);
  });
});

describe('ingest', () => {
  const company = () => db.prisma.company.findUniqueOrThrow({ where: { slug: 'zoho' } });
  const report = (companyId: string, body: string, month: string) => ({
    body, companyId, askedMonth: new Date(`${month}-01`), source: { kind: 'CONTRIBUTED' as const, authorHandle: 'leaky', reportedAt: new Date() },
  });

  it('a repeat adds a source and keeps the most recent month', async () => {
    const ingest = app.get(IngestService);
    const { id } = await company();
    const first = await ingest.ingest(report(id, 'Explain a write-ahead log.', '2026-09'));
    const older = await ingest.ingest(report(id, 'explain a WRITE ahead log', '2026-03'));
    const newer = await ingest.ingest(report(id, 'Explain a write-ahead log', '2026-11'));
    expect([first.duplicate, older.duplicate, newer.duplicate]).toEqual([false, true, true]);
    expect(newer.questionId).toBe(first.questionId);
    const q = await db.prisma.question.findUniqueOrThrow({ where: { id: first.questionId }, include: { sources: true } });
    expect(q.body).toBe('Explain a write-ahead log.');
    expect(q.timesReported).toBe(3);
    expect(q.askedMonth).toEqual(new Date('2026-11-01'));
    expect(q.sources.map((s) => s.authorHandle)).toEqual([null, null, null]);
    expect((await company()).coverageScore).toBe(15);
  });

  it('simultaneous reports still make one row', async () => {
    const { id } = await company();
    const results = await Promise.all(Array.from({ length: 6 }, () => app.get(IngestService).ingest(report(id, 'What is a bloom filter?', '2026-10'))));
    expect(new Set(results.map((r) => r.questionId)).size).toBe(1);
    expect((await db.prisma.question.findUniqueOrThrow({ where: { id: results[0]!.questionId } })).timesReported).toBe(6);
  });

  it('a removed question stays removed', async () => {
    const { id } = await company();
    const { questionId } = await app.get(IngestService).ingest(report(id, 'Removed one', '2026-01'));
    await db.prisma.question.update({ where: { id: questionId }, data: { status: 'REMOVED' } });
    await app.get(IngestService).ingest(report(id, 'Removed one', '2026-12'));
    await get(`/questions/${questionId}`).expect(404);
  });
});

describe('study topics', () => {
  it('lists each wording once, with every company that asked it and a full answer', async () => {
    const java = await ok('/categories/java');
    expect(java.study).toHaveLength(8);
    expect(java.liveCount).toBe(16);
    for (const i of java.study) {
      expect(i.companies).toHaveLength(2);
      expect(i.roles.map((r: { slug: string }) => r.slug)).toContain('backend-engineer');
      expect(i.answer).toContain('```java');
      expect(i.answerReviewed).toBe(false);
    }
    const reports = java.study.map((i: { question: { timesReported: number } }) => i.question.timesReported);
    expect(reports).toEqual([...reports].sort((a: number, b: number) => b - a));
    expect(reports.reduce((a: number, b: number) => a + b, 0)).toBe(java.reportCount);
    expect((await ok(`/questions/${java.study[0].question.id}`)).answer).toBe(java.study[0].answer);
  });

  it('leaves topics without answers as they were', async () => {
    expect((await ok('/categories/databases')).study).toEqual([]);
    const answered = Object.fromEntries((await ok('/categories')).map((c: { slug: string; answered: number }) => [c.slug, c.answered]));
    expect(answered).toMatchObject({ java: 8, 'spring-boot': 8, sql: 8, react: 8, python: 8, databases: 0 });
  });

  it('needs answers for half of the questions before a topic becomes a study page', async () => {
    const { questions } = await ok('/categories/databases');
    const key = answerKey(questions[0].body);
    await db.prisma.answer.create({ data: { key, body: 'One answer is not enough.' } });
    try {
      expect((await ok('/categories/databases')).study).toEqual([]);
      const topics: { slug: string; answered: number; isStudy: boolean }[] = await ok('/categories');
      expect(topics.find((t) => t.slug === 'databases')).toMatchObject({ answered: 1, isStudy: false });
      expect(topics.find((t) => t.slug === 'java')).toMatchObject({ answered: 8, isStudy: true });
    } finally {
      await db.prisma.answer.delete({ where: { key } });
    }
  });
});

describe('rule 3: public responses never name a contributor', () => {
  it('no response field or schema mentions one', async () => {
    const id = (await ok('/questions')).items[0].id;
    const bodies = await Promise.all(['/questions', `/questions/${id}`, '/companies/razorpay', '/trending', '/stats'].map(ok));
    // Schemas an anonymous or employer-side caller can receive: everything outside the owner's own account.
    const own = /^(Me|Session|Register|Login|Email|UpdateMe|Reset|Token|Save)Dto$/;
    const doc = openApiDocument(app);
    const schemas = Object.entries(doc.components!.schemas!).filter(([name]) => !own.test(name) && name !== 'PersonDto');
    // PersonDto is the admin account list. It may be reachable from that one guarded address and nowhere else.
    const users = (name: string) => [
      ...Object.entries(doc.paths).filter(([, p]) => JSON.stringify(p).includes(`/${name}"`)).map(([path]) => path),
      ...Object.entries(doc.components!.schemas!).filter(([, s]) => JSON.stringify(s).includes(`/${name}"`)).map(([other]) => other),
    ];
    expect(users('PersonDto')).toEqual(['PeoplePageDto']);
    expect(users('PeoplePageDto')).toEqual(['/api/admin/people']);
    const text = JSON.stringify([bodies, schemas]);
    expect(text).not.toMatch(/contributor|authorHandle|userId|"handle"|"email"/i);
  });
});

describe('platform', () => {
  it('caches successes only', async () => {
    expect((await get('/stats')).headers['cache-control']).toMatch(/public/);
    expect((await get('/companies/porter')).headers['cache-control'] ?? '').not.toMatch(/public/);
    expect((await get('/health').expect(200)).headers['cache-control']).toBe('no-store');
  });

  it('reports sample data so the site can say so', async () => {
    expect((await ok('/stats')).sampleData).toBe(true);
  });

  it('rate limits callers without the internal key', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await request(app.getHttpServer()).get('/api/roles')).status);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });
});

describe('API contract', () => {
  it('openapi.json is up to date: run `pnpm openapi` and copy it to the frontend', () => {
    // The order of parameters means nothing, and depends on which compiler built the code.
    const tidy = (text: string) => JSON.parse(text, (key, value) =>
      (key === 'parameters' && Array.isArray(value) ? [...value].sort((a, b) => a.name.localeCompare(b.name)) : value));
    expect(tidy(JSON.stringify(openApiDocument(app)))).toEqual(tidy(readFileSync('openapi.json', 'utf8')));
  });

  it('describes every field the API returns', async () => {
    const schemas = openApiDocument(app).components!.schemas! as Record<string, { properties: object }>;
    const pairs = [['QuestionDto', (await ok('/questions')).items[0]], ['CompanyDto', await ok('/companies/razorpay')], ['StatsDto', await ok('/stats')]] as const;
    for (const [name, body] of pairs) {
      expect(Object.keys(schemas[name]!.properties).sort()).toEqual(Object.keys(body).sort());
    }
  });
});
