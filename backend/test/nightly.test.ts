import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { User } from '@prisma/client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { seed } from '../seed/seed';
import { AppModule } from '../src/app.module';
import { configure } from '../src/app.setup';
import { SessionsService } from '../src/auth/sessions.service';
import { loadConfig } from '../src/common/config';
import { SiteService } from '../src/common/site.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { jobDay, NightlyService } from '../src/questions/nightly.service';
import { testDatabase } from './database';

const KEY = 'test-internal-key-0123456789';
let db: Awaited<ReturnType<typeof testDatabase>>;
let app: NestExpressApplication;
let admin: { user: User; token: string };
const refresh = vi.fn(async () => true);

const call = (method: 'get' | 'post', path: string, token?: string) => {
  const r = request(app.getHttpServer())[method](`/api${path}`).set('x-internal-key', KEY);
  return token ? r.set('authorization', `Bearer ${token}`) : r;
};
async function person(handle: string, isAdmin = false) {
  const user = await db.prisma.user.create({ data: { email: `${handle}@example.com`, handle, emailVerifiedAt: new Date(), isAdmin } });
  return { user, token: (await app.get(SessionsService).start(user)).session.accessToken };
}
const monthsAhead = (n: number) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 15)); };

beforeAll(async () => {
  Object.assign(process.env, { INTERNAL_API_KEY: KEY, RATE_LIMIT_PER_MINUTE: '1000', JWT_SECRET: 'test-secret-test-secret-test-secret' });
  db = await testDatabase('nightly');
  await seed(db.prisma);
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue(db.prisma)
    .overrideProvider(SiteService).useValue({ refresh })
    .compile();
  app = configure(module.createNestApplication<NestExpressApplication>(), loadConfig());
  await app.init();
  admin = await person('boss', true);
});
afterEach(() => { refresh.mockClear(); });
afterAll(async () => {
  await app?.close();
  await db?.close();
});

describe('hiding a question', () => {
  const pick = async (slug = 'razorpay') => (await call('get', `/questions?company=${slug}`)).body.items[0].id as string;

  it('is for admins, and needs a reason', async () => {
    const id = await pick();
    await call('post', `/admin/questions/${id}/hide`).send({ reason: 'Names a person' }).expect(401);
    const { token } = await person('ordinary');
    await call('post', `/admin/questions/${id}/hide`, token).send({ reason: 'Names a person' }).expect(404);
    await call('post', `/admin/questions/${id}/restore`, token).expect(404);
    await call('get', '/admin/questions/hidden', token).expect(404);
    await call('post', `/admin/questions/${id}/hide`, admin.token).send({}).expect(400);
    await call('get', `/questions/${id}`).expect(200);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('removes it everywhere at once, keeps every row, and can be undone', async () => {
    const id = await pick();
    const saver = await person('saver');
    await call('post', '/saved', saver.token).send({ questionId: id }).expect(200);
    const company = () => db.prisma.company.findUniqueOrThrow({ where: { slug: 'razorpay' } });
    const row = () => db.prisma.question.findUniqueOrThrow({ where: { id }, include: { sources: true } });
    const [before, coverage] = [await row(), (await company()).coverageScore];

    const both = await Promise.all([1, 2].map(() => call('post', `/admin/questions/${id}/hide`, admin.token).send({ reason: 'Names the interviewer' })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(refresh).toHaveBeenCalledTimes(1);
    await call('get', `/questions/${id}`).expect(404);
    for (const path of ['/companies/razorpay', '/questions?company=razorpay&pageSize=50', '/questions?company=razorpay&archived=true', '/trending', '/sitemap'])
      expect((await call('get', path).expect(200)).text, path).not.toContain(id);
    expect((await call('get', '/saved', saver.token)).body).toEqual([]);
    expect((await company()).coverageScore).toBe(coverage - 1);

    const hidden = (await call('get', '/admin/questions/hidden', admin.token).expect(200)).body;
    expect(hidden).toHaveLength(1);
    expect(hidden[0]).toMatchObject({ reason: 'Names the interviewer', question: { id } });

    await call('post', `/admin/questions/${id}/restore`, admin.token).expect(200);
    await call('post', `/admin/questions/${id}/restore`, admin.token).expect(409);
    const after = await row();
    expect({ ...after, freshnessScore: 0 }).toEqual({ ...before, freshnessScore: 0 });
    expect((await company()).coverageScore).toBe(coverage);
    expect((await call('get', '/saved', saver.token)).body).toHaveLength(1);
    expect((await db.prisma.questionAction.findMany({ where: { questionId: id }, orderBy: { createdAt: 'asc' } })).map((a) => [a.action, a.moderatorId]))
      .toEqual([['hide', admin.user.id], ['restore', admin.user.id]]);
  });

  it('closes a company page that falls below its threshold', async () => {
    const company = await db.prisma.company.findFirstOrThrow({ where: { coverageScore: 5 } });
    const id = (await db.prisma.question.findFirstOrThrow({ where: { companyId: company.id } })).id;
    await call('get', `/companies/${company.slug}`).expect(200);
    await call('post', `/admin/questions/${id}/hide`, admin.token).send({ reason: 'Not a question' }).expect(200);
    await call('get', `/companies/${company.slug}`).expect(404);
    await call('post', `/admin/questions/${id}/restore`, admin.token).expect(200);
    await call('get', `/companies/${company.slug}`).expect(200);
  });

  it('does not bring back a removed question, or find one that does not exist', async () => {
    const q = await db.prisma.question.create({ data: { body: 'Removed for good.', fingerprint: 'removed', status: 'REMOVED' } });
    await call('post', `/admin/questions/${q.id}/restore`, admin.token).expect(409);
    await call('post', '/admin/questions/nope/hide', admin.token).send({ reason: 'Missing' }).expect(404);
  });
});

describe('nightly freshness', () => {
  it('starts a new day at 02:00 in India', () => {
    expect(jobDay(new Date('2026-12-28T20:29:00Z'))).toBe('2026-12-28'); // 01:59 IST on the 29th
    expect(jobDay(new Date('2026-12-28T20:30:00Z'))).toBe('2026-12-29');
  });

  it('runs once a day, even when several servers try together', async () => {
    const nightly = app.get(NightlyService);
    const now = new Date();
    const runs = await Promise.all([1, 2, 3].map(() => nightly.runIfDue(now)));
    expect(runs.filter(Boolean)).toHaveLength(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(await nightly.runIfDue(now)).toBeNull();
  });

  it('ages questions, archives faded ones, and leaves held and removed ones alone', async () => {
    const hiddenId = (await db.prisma.question.findFirstOrThrow({ where: { status: 'LIVE', roundType: 'AI_AUGMENTED' } })).id;
    await db.prisma.question.update({ where: { id: hiddenId }, data: { status: 'HELD' } });
    const count = (status: 'LIVE' | 'ARCHIVED' | 'REMOVED') => db.prisma.question.count({ where: { status } });
    const [live, archived, removed] = [await count('LIVE'), await count('ARCHIVED'), await count('REMOVED')];
    const sample = await db.prisma.question.findFirstOrThrow({ where: { status: 'LIVE', roundType: 'ALGORITHM_SCREEN' }, orderBy: { askedMonth: 'desc' } });

    const result = (await app.get(NightlyService).runIfDue(monthsAhead(12)))!;
    expect(result.archived).toBeGreaterThan(0);
    expect(await count('LIVE')).toBe(live - result.archived);
    expect(await count('ARCHIVED')).toBe(archived + result.archived);
    expect(await count('REMOVED')).toBe(removed);
    expect((await db.prisma.question.findUniqueOrThrow({ where: { id: hiddenId } })).status).toBe('HELD');
    expect((await db.prisma.question.findUniqueOrThrow({ where: { id: sample.id } })).freshnessScore).toBeLessThan(sample.freshnessScore);
    await call('get', '/companies/razorpay').expect(200); // ageing never closes a page
  });

  it('tries again when a run fails', async () => {
    const broken = new NightlyService({
      $transaction: (work: (tx: unknown) => Promise<unknown>, options: object) => db.prisma.$transaction((tx) => work(
        new Proxy(tx, { get: (target, key) => (key === 'question' ? { groupBy: async () => { throw new Error('boom'); } } : Reflect.get(target, key)) })), options),
    } as never, { refresh } as never);
    await expect(broken.runIfDue(monthsAhead(13))).rejects.toThrow('boom');
    expect(await app.get(NightlyService).runIfDue(monthsAhead(13))).not.toBeNull();
  });
});

describe('telling the website', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('sends the shared key, and never throws when the website is down', async () => {
    const site = new SiteService();
    const fetched = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetched);
    expect(await site.refresh()).toBe(true);
    expect(fetched).toHaveBeenCalledWith('http://localhost:3000/api/revalidate', expect.objectContaining({ method: 'POST', headers: { 'x-internal-key': KEY } }));
    vi.stubGlobal('fetch', async () => { throw new Error('down'); });
    expect(await site.refresh()).toBe(false);
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));
    expect(await site.refresh()).toBe(false);
  });
});
