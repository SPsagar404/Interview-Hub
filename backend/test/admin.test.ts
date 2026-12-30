import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Prisma, User } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { seed } from '../seed/seed';
import { AppModule } from '../src/app.module';
import { configure } from '../src/app.setup';
import { setAdmin } from '../src/auth/admin-access';
import { SessionsService } from '../src/auth/sessions.service';
import { loadConfig } from '../src/common/config';
import { SiteService } from '../src/common/site.service';
import { fingerprint } from '../src/db/fingerprint';
import { monthStart } from '../src/db/freshness';
import { PrismaService } from '../src/prisma/prisma.service';
import { IngestService } from '../src/questions/ingest.service';
import { testDatabase } from './database';

const KEY = 'test-internal-key-0123456789';
interface Person { user: User; token: string }
let db: Awaited<ReturnType<typeof testDatabase>>;
let app: NestExpressApplication;
let admin: Person;
let other: Person;
let companyId: string;
const refresh = vi.fn(async () => true);

const call = (method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string, who?: Person) => {
  const r = request(app.getHttpServer())[method](`/api${path}`).set('x-internal-key', KEY);
  return who ? r.set('authorization', `Bearer ${who.token}`) : r;
};
async function person(handle: string, isAdmin = false): Promise<Person> {
  const user = await db.prisma.user.create({ data: { email: `${handle}@example.com`, handle, emailVerifiedAt: new Date(), isAdmin } });
  return { user, token: (await app.get(SessionsService).start(user)).session.accessToken };
}
const add = (body: string, data: Partial<Prisma.QuestionUncheckedCreateInput> = {}) => db.prisma.question.create({
  data: {
    body, companyId, fingerprint: fingerprint(data.companyId === undefined ? companyId : data.companyId, body), askedMonth: monthStart(new Date(), 1),
    sources: { create: { sourceKind: 'SCRAPED', reportedAt: new Date('2026-12-01') } }, ...data,
  },
});
const row = (id: string) => db.prisma.question.findUniqueOrThrow({ where: { id } });
const merge = (id: string, intoId: string) => call('post', `/admin/questions/${id}/merge`, admin).send({ intoId });

beforeAll(async () => {
  Object.assign(process.env, { INTERNAL_API_KEY: KEY, RATE_LIMIT_PER_MINUTE: '1000', JWT_SECRET: 'test-secret-test-secret-test-secret' });
  db = await testDatabase('admin');
  await seed(db.prisma);
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue(db.prisma)
    .overrideProvider(SiteService).useValue({ refresh })
    .compile();
  app = configure(module.createNestApplication<NestExpressApplication>(), loadConfig());
  await app.init();
  [admin, other] = [await person('boss', true), await person('ordinary')];
  companyId = (await db.prisma.company.findUniqueOrThrow({ where: { slug: 'razorpay' } })).id;
});
afterAll(async () => {
  await app?.close();
  await db?.close();
});

describe('who may use it', () => {
  it('nobody but admins', async () => {
    const { id } = await add('Is this guarded?');
    for (const [method, path] of [['get', `/admin/questions/${id}`], ['patch', `/admin/questions/${id}`], ['post', `/admin/questions/${id}/merge`], ['get', '/admin/analytics'], ['get', '/admin/questions'], ['post', '/admin/questions'], ['put', `/admin/questions/${id}/note`],
      ['get', '/admin/people'], ['patch', `/admin/people/${other.user.id}`], ['get', '/admin/catalog/roles'], ['post', '/admin/catalog/roles'], ['delete', '/admin/catalog/roles/x'], ['post', '/admin/docs-session']] as const) {
      await call(method, path).expect(401);
      await call(method, path, other).expect(404);
    }
  });
});

describe('correcting labels', () => {
  it('changes labels, never the text, and logs what changed', async () => {
    const [category, role] = [await db.prisma.category.findFirstOrThrow(), await db.prisma.role.findFirstOrThrow()];
    const roleIds = async () => (await db.prisma.questionRole.findMany({ where: { questionId: q.id } })).map((r) => r.roleId).sort();
    const q = await add('Text that must survive an edit.', { roundType: 'ALGORITHM_SCREEN' });
    refresh.mockClear();
    await call('patch', `/admin/questions/${q.id}`, admin)
      .send({ roundType: 'TAKE_HOME', aiPolicy: 'ALLOWED', categoryId: category.id, roleIds: [role.id], body: 'Rewritten', origin: 'GENERATED', status: 'REMOVED' }).expect(200);
    expect(refresh).toHaveBeenCalledTimes(1);
    const after = await row(q.id);
    expect(after).toEqual({ ...q, roundType: 'TAKE_HOME', aiPolicy: 'ALLOWED', categoryId: category.id, freshnessScore: after.freshnessScore });
    expect(await roleIds()).toEqual([role.id]);
    expect(after.freshnessScore).toBeCloseTo(0.5 ** (1 / 6)); // a take-home ages faster
    expect((await db.prisma.questionAction.findFirstOrThrow({ where: { questionId: q.id } })).reason).toContain('roundType: ALGORITHM_SCREEN to TAKE_HOME');

    await call('patch', `/admin/questions/${q.id}`, admin).send({ categoryId: null }).expect(200);
    expect(await row(q.id)).toMatchObject({ categoryId: null });
    expect(await roleIds()).toEqual([role.id]); // left out means left alone
    await call('patch', `/admin/questions/${q.id}`, admin).send({ categoryId: null }).expect(200);
    expect(refresh).toHaveBeenCalledTimes(2); // nothing changed the last time
    expect(await db.prisma.questionAction.count({ where: { questionId: q.id } })).toBe(2);
  });

  it('refuses unknown values and missing questions, and keeps a hidden one hidden', async () => {
    const q = await add('Hidden while edited.', { status: 'HELD' });
    await call('patch', `/admin/questions/${q.id}`, admin).send({ roundType: 'NOPE' }).expect(400);
    await call('patch', `/admin/questions/${q.id}`, admin).send({ roundType: null }).expect(400);
    await call('patch', `/admin/questions/${q.id}`, admin).send({ categoryId: 'nope' }).expect(422);
    await call('patch', '/admin/questions/nope', admin).send({ aiPolicy: 'ALLOWED' }).expect(404);
    await call('patch', `/admin/questions/${q.id}`, admin).send({ roundType: 'DOMAIN' }).expect(200);
    expect(await row(q.id)).toMatchObject({ status: 'HELD', roundType: 'DOMAIN' });
  });
});

describe('several roles', () => {
  const roles = async (id: string) => (await db.prisma.questionRole.findMany({ where: { questionId: id }, include: { role: true } })).map((r) => r.role.slug).sort();
  const idOf = async (slug: string) => (await db.prisma.role.findUniqueOrThrow({ where: { slug } })).id;

  it('are set, logged by name and cleared, and an unknown one changes nothing', async () => {
    const q = await add('Asked for more than one role?');
    const both = [await idOf('backend-engineer'), await idOf('software-engineer')];
    const edit = (roleIds: unknown) => call('patch', `/admin/questions/${q.id}`, admin).send({ roleIds });
    await edit(both).expect(200);
    await edit([...both].reverse()).expect(200); // the same roles, so nothing to log
    expect(await roles(q.id)).toEqual(['backend-engineer', 'software-engineer']);
    await edit([both[0], 'nope']).expect(422);
    await edit(null).expect(400);
    await edit([both[0], both[0]]).expect(400);
    expect(await roles(q.id)).toHaveLength(2);
    expect((await call('get', `/admin/questions/${q.id}`, admin)).body.roleIds.sort()).toEqual([...both].sort());
    await edit([]).expect(200);
    expect(await roles(q.id)).toEqual([]);
    const log = await db.prisma.questionAction.findMany({ where: { questionId: q.id }, orderBy: { createdAt: 'asc' } });
    expect(log.map((l) => l.reason)).toEqual(['roles: none to Backend engineer, Software engineer (SDE)', 'roles: Backend engineer, Software engineer (SDE) to none']);
  });

  it('add up when a question is reported again or merged', async () => {
    const report = async (slug: string) => app.get(IngestService).ingest({ body: 'Which roles keep this one?', companyId, roleIds: [await idOf(slug)], askedMonth: monthStart(new Date()), source: { kind: 'SCRAPED', reportedAt: new Date() } });
    const { questionId } = await report('data-engineer');
    await report('data-scientist');
    expect(await roles(questionId)).toEqual(['data-engineer', 'data-scientist']);
    const into = await add('Which roles are kept?', { roles: { create: { roleId: await idOf('data-engineer') } } });
    await merge(questionId, into.id).expect(200);
    expect(await roles(into.id)).toEqual(['data-engineer', 'data-scientist']);
  });

  it('keep a role in use from being deleted', async () => {
    await call('delete', `/admin/catalog/roles/${await idOf('ai-engineer')}`, admin).expect(409);
  });
});

describe('merging duplicates', () => {
  it('suggests the closest wording from the same company', async () => {
    const q = await add('How would you design a wallet ledger service?');
    const near = await add('Design a wallet ledger service.');
    const elsewhere = await db.prisma.company.findUniqueOrThrow({ where: { slug: 'zoho' } });
    const far = await add('How would you design a wallet ledger service please?', { companyId: elsewhere.id });
    const { similar } = (await call('get', `/admin/questions/${q.id}`, admin).expect(200)).body;
    expect(similar[0].id).toBe(near.id);
    expect(similar.map((s: { id: string }) => s.id)).not.toContain(far.id);
  });

  it('moves reports, saves, credit and the note, and counts one person once', async () => {
    const [recent, older] = [monthStart(new Date()), monthStart(new Date(), 5)];
    const from = await add('Explain idempotency keys for payouts.', { timesReported: 3, askedMonth: recent, askedMonthPrecision: 'exact', verificationTier: 'VERIFIED', aiPolicy: 'EXPECTED', roundType: 'DOMAIN', approachNote: { create: { body: 'A note.' } } });
    const into = await add('How do idempotency keys work in payouts?', { timesReported: 2, askedMonth: older, aiPolicy: 'PROHIBITED' });
    const earlier = await add('Payout idempotency?', { status: 'REMOVED', mergedIntoId: from.id });
    const people = [other, await person('both_saver')];
    const contributors = await Promise.all(people.map((p) => db.prisma.contributor.create({ data: { userId: p.user.id } })));
    await db.prisma.contribution.createMany({ data: [
      { contributorId: contributors[0]!.id, questionId: from.id, state: 'accepted' }, { contributorId: contributors[0]!.id, questionId: into.id, state: 'accepted' },
      { contributorId: contributors[1]!.id, questionId: from.id, state: 'accepted' },
    ] });
    await db.prisma.savedQuestion.createMany({ data: [{ userId: other.user.id, questionId: from.id }, { userId: other.user.id, questionId: into.id }, { userId: people[1]!.user.id, questionId: from.id }] });
    const coverage = async () => { await app.get(IngestService).refreshCompany(companyId); return (await db.prisma.company.findUniqueOrThrow({ where: { id: companyId } })).coverageScore; };
    const before = await coverage();

    await merge(from.id, into.id).expect(200);
    expect(await row(into.id)).toMatchObject({
      body: into.body, timesReported: 4, verificationTier: 'VERIFIED', askedMonth: recent, askedMonthPrecision: 'exact', roundType: 'DOMAIN', aiPolicy: 'PROHIBITED', status: 'LIVE',
    });
    expect(await row(from.id)).toMatchObject({ status: 'REMOVED', mergedIntoId: into.id, body: from.body });
    expect((await row(earlier.id)).mergedIntoId).toBe(into.id);
    expect(await db.prisma.questionSource.count({ where: { questionId: into.id } })).toBe(2);
    expect(await db.prisma.savedQuestion.count({ where: { questionId: into.id } })).toBe(2);
    expect(await db.prisma.savedQuestion.count({ where: { questionId: from.id } })).toBe(0);
    expect(await db.prisma.contribution.count({ where: { questionId: from.id } })).toBe(0);
    expect((await db.prisma.company.findUniqueOrThrow({ where: { id: companyId } })).coverageScore).toBe(before - 1);

    // Old links lead to the question that was kept.
    for (const id of [from.id, earlier.id]) expect((await call('get', `/questions/${id}`).expect(200)).body).toMatchObject({ id: into.id, approachNote: 'A note.' });
    // The old wording, reported again, counts for it too.
    const again = await app.get(IngestService).ingest({ body: from.body, companyId, askedMonth: recent, source: { kind: 'SCRAPED', reportedAt: new Date() } });
    expect(again).toEqual({ questionId: into.id, duplicate: true });
    expect((await row(into.id)).timesReported).toBe(5);
    expect((await row(from.id)).status).toBe('REMOVED');
    // Hiding the kept question hides the old links as well.
    await call('post', `/admin/questions/${into.id}/hide`, admin).send({ reason: 'Checking links' }).expect(200);
    await call('get', `/questions/${from.id}`).expect(404);
  });

  it('does not count a sender again for a wording that was merged away', async () => {
    const sender = await person('resender');
    const text = 'Why would a payout webhook be delivered out of order?';
    const publish = async () => {
      const id = (await call('post', '/debriefs', sender).send({ companyName: 'Razorpay', roleTitle: 'SDE', roundType: 'DOMAIN', askedMonth: new Date().toISOString().slice(0, 7), aiPolicy: 'UNKNOWN', questions: [text] }).expect(201)).body.id;
      return (await call('post', `/admin/moderation/${id}/decide`, admin).send({ decision: 'accept', companyName: 'Razorpay', roundType: 'DOMAIN', tier: 'REPORTED', questions: [{ index: 0 }] }).expect(200)).body.questionIds[0] as string;
    };
    const from = await publish();
    const into = await add('Payout webhooks arriving out of order: why?');
    await merge(from, into.id).expect(200);
    expect(await publish()).toBe(into.id);
    expect((await row(into.id)).timesReported).toBe(2);
  });

  it('refuses bad pairs, and survives two merges in opposite directions', async () => {
    const [a, b] = [await add('First of a pair?'), await add('Second of a pair?')];
    const zoho = await db.prisma.company.findUniqueOrThrow({ where: { slug: 'zoho' } });
    const foreign = await add('First of a pair?', { companyId: zoho.id });
    await merge(a.id, a.id).expect(422);
    await merge(a.id, foreign.id).expect(422);
    await merge(a.id, 'nope').expect(404);
    const results = await Promise.all([merge(a.id, b.id), merge(b.id, a.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const [left, right] = [await row(a.id), await row(b.id)];
    expect([left.status, right.status].sort()).toEqual(['LIVE', 'REMOVED']);
    await expect(db.prisma.question.update({ where: { id: left.status === 'REMOVED' ? a.id : b.id }, data: { status: 'LIVE' } })).rejects.toThrow(/merged_is_removed/);
  });
});

describe('managing questions', () => {
  it('finds questions in any state', async () => {
    const q = await add('Zanzibar permission model question?', { status: 'HELD' });
    const find = async (query: string) => (await call('get', `/admin/questions?${query}`, admin).expect(200)).body;
    expect((await find('q=zanzibar')).items).toMatchObject([{ id: q.id, status: 'HELD' }]);
    expect((await find('q=zanzibar&status=LIVE')).total).toBe(0);
    expect((await find('')).total).toBe(await db.prisma.question.count());
  });

  it('adds one from a public post, once, and never as verified', async () => {
    const post = { body: 'How would you page through a billion ledger rows?', companyName: 'razorpay', roundType: 'DOMAIN', aiPolicy: 'UNKNOWN', askedMonth: '2026-11', tier: 'REPORTED', sourceUrl: 'https://example.com/post/1' };
    const send = (over = {}) => call('post', '/admin/questions', admin).send({ ...post, ...over });
    await send({ tier: 'VERIFIED' }).expect(400);
    await send({ sourceUrl: 'javascript:alert(1)' }).expect(400);
    await send({ askedMonth: '2099-01' }).expect(422);
    await send({ companyName: 'Nobody Ltd' }).expect(422);
    await send({ categoryId: 'nope' }).expect(422);
    expect(await db.prisma.question.count({ where: { body: post.body } })).toBe(0);
    const first = (await send().expect(200)).body;
    expect(first.duplicate).toBe(false);
    expect(await row(first.id)).toMatchObject({ origin: 'REPORTED', askedMonthPrecision: 'approx', timesReported: 1 });
    await send().expect(409);
    expect((await send({ sourceUrl: 'https://example.com/post/2' }).expect(200)).body).toMatchObject({ id: first.id, duplicate: true });
    expect((await row(first.id)).timesReported).toBe(2);
  });

  it('changes the evidence, with proof for Verified', async () => {
    const q = await add('Evidence can be corrected?');
    await call('patch', `/admin/questions/${q.id}`, admin).send({ verificationTier: 'VERIFIED' }).expect(422);
    await call('patch', `/admin/questions/${q.id}`, admin).send({ verificationTier: 'VERIFIED', proofSeen: true }).expect(200);
    expect((await row(q.id)).verificationTier).toBe('VERIFIED');
  });

  it('writes, replaces and takes away an approach note of 80 to 150 words', async () => {
    const q = await add('Needs an approach note?');
    const put = (body: string | null) => call('put', `/admin/questions/${q.id}/note`, admin).send({ body });
    await put('Too short.').expect(422);
    await put('word '.repeat(151)).expect(422);
    await put('first '.repeat(80)).expect(200);
    await put('second '.repeat(150)).expect(200);
    expect((await call('get', `/questions/${q.id}`)).body.approachNote).toMatch(/^second/);
    await put(null).expect(200);
    const detail = (await call('get', `/admin/questions/${q.id}`, admin)).body;
    expect(detail.note).toBeNull();
    expect(detail.history.map((h: { action: string }) => h.action)).toEqual(['note', 'note', 'note']);
  });
});

describe('full answers', () => {
  const put = (id: string, body: string | null) => call('put', `/admin/questions/${id}/answer`, admin).send({ body });
  const text = 'Use an index.\n\n```sql\nSELECT 1;\n```\n\nThen measure it again.';

  it('serve every company that asked the same thing, and never touch the question', async () => {
    const zoho = await db.prisma.company.findUniqueOrThrow({ where: { slug: 'zoho' } });
    const [here, there] = [await add('How do you answer once?'), await add('how do you answer ONCE', { companyId: zoho.id })];
    await call('put', `/admin/questions/${here.id}/answer`, other).send({ body: text }).expect(404);
    await put(here.id, 'Too short.').expect(400);
    await put('nope', text).expect(404);
    await put(here.id, text).expect(200);
    for (const id of [here.id, there.id]) expect((await call('get', `/questions/${id}`)).body).toMatchObject({ answer: text, answerReviewed: true });
    expect(await row(here.id)).toEqual(here);
    expect((await call('get', `/questions/${here.id}`)).text).not.toContain(admin.user.id);
    await put(there.id, null).expect(200);
    const detail = (await call('get', `/admin/questions/${here.id}`, admin)).body;
    expect(detail.answer).toBeNull();
    expect(detail.history[0]).toMatchObject({ action: 'answer', reason: 'written' });
  });

  it('move with a merge, unless the kept question has its own', async () => {
    const [a, b, c] = [await add('Answer moves from here?'), await add('Answer moves to here?'), await add('This one has its own?')];
    await put(a.id, text).expect(200);
    await put(c.id, `${text} Own.`).expect(200);
    await merge(a.id, b.id).expect(200);
    expect((await call('get', `/questions/${b.id}`)).body.answer).toBe(text);
    await merge(b.id, c.id).expect(200);
    expect((await call('get', `/questions/${c.id}`)).body.answer).toBe(`${text} Own.`);
  });
});

describe('managing companies, roles and topics', () => {
  it('adds, renames and deletes, and keeps the address when renaming', async () => {
    for (const kind of ['companies', 'roles', 'topics']) {
      const list = async () => (await call('get', `/admin/catalog/${kind}`, admin).expect(200)).body as { id: string; name: string; slug: string; aliases: string[] }[];
      await call('post', `/admin/catalog/${kind}`, admin).send({ name: 'Quokka Things', group: 'Test', aliases: ['QT', ''] }).expect(200);
      await call('post', `/admin/catalog/${kind}`, admin).send({ name: 'quokka things' }).expect(409);
      const made = (await list()).find((e) => e.name === 'Quokka Things')!;
      expect(made.aliases).toEqual(kind === 'topics' ? [] : ['QT']);
      await call('patch', `/admin/catalog/${kind}/${made.id}`, admin).send({ name: 'Quokka Works' }).expect(200);
      expect((await list()).find((e) => e.id === made.id)).toEqual({ ...made, name: 'Quokka Works' });
      await call('delete', `/admin/catalog/${kind}/${made.id}`, admin).expect(200);
      await call('delete', `/admin/catalog/${kind}/${made.id}`, admin).expect(404);
    }
    await call('get', '/admin/catalog/users', admin).expect(404);
  });

  it('never deletes one that questions use, or lets two companies share a name', async () => {
    await call('delete', `/admin/catalog/companies/${companyId}`, admin).expect(409);
    const zoho = await db.prisma.company.findUniqueOrThrow({ where: { slug: 'zoho' } });
    await call('patch', `/admin/catalog/companies/${zoho.id}`, admin).send({ name: 'RAZORPAY' }).expect(409);
    expect((await db.prisma.company.findUniqueOrThrow({ where: { slug: 'zoho' } })).name).toBe(zoho.name);
  });
});

describe('managing people', () => {
  it('finds and blocks an account, without saying what it sent', async () => {
    const who = await person('spammer');
    const { items } = (await call('get', '/admin/people?q=SPAMMER', admin).expect(200)).body;
    expect(items).toHaveLength(1);
    expect(Object.keys(items[0]).sort()).toEqual(['blocked', 'email', 'emailVerified', 'handle', 'id', 'isAdmin', 'joinedAt']);
    const debrief = { companyName: 'Zoho', roleTitle: 'QA', roundType: 'DOMAIN', askedMonth: '2026-11', aiPolicy: 'UNKNOWN', questions: ['Is a blocked account stopped here?'] };
    await call('patch', `/admin/people/${who.user.id}`, admin).send({ blocked: true, isAdmin: true }).expect(200);
    await call('post', '/debriefs', who).send(debrief).expect(403);
    expect((await db.prisma.user.findUniqueOrThrow({ where: { id: who.user.id } })).isAdmin).toBe(false);
    await call('patch', `/admin/people/${who.user.id}`, admin).send({ blocked: false }).expect(200);
    await call('post', '/debriefs', who).send(debrief).expect(201);
    await call('patch', `/admin/people/${admin.user.id}`, admin).send({ blocked: true }).expect(422);
    await call('patch', '/admin/people/nope', admin).send({ blocked: true }).expect(404);
  });
});

describe('numbers', () => {
  it('adds up, and names no person', async () => {
    const who = await person('counted');
    const at = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000);
    const base = { userId: who.user.id, companyName: 'X', roleTitle: 'Y', roundType: 'DOMAIN' as const, rawBody: '', askedMonth: monthStart(new Date()), questions: ['q'] };
    await db.prisma.debrief.deleteMany({ where: { contributions: { none: {} } } });
    const start = (await call('get', '/admin/analytics', admin).expect(200)).body;
    await db.prisma.debrief.createMany({ data: [
      { ...base, submittedAt: at(1) }, { ...base, submittedAt: at(60) },
      { ...base, submittedAt: at(24 * 20), decidedAt: at(24 * 20 - 10), state: 'rejected' },
      { ...base, submittedAt: at(24 * 200), decidedAt: at(24 * 199), state: 'accepted' },
    ] });
    const res = await call('get', '/admin/analytics', admin).expect(200);
    const now = res.body;
    expect(now).toMatchObject({ waiting: start.waiting + 2, overdue: start.overdue + 1, rejected30: start.rejected30 + 1, accepted30: start.accepted30, companyMinimum: 5 });
    expect(now.live).toBe(await db.prisma.question.count({ where: { status: 'LIVE' } }));
    expect(now.weeks).toHaveLength(12);
    const total = (w: { debriefs: number }[]) => w.reduce((n, x) => n + x.debriefs, 0);
    expect(total(now.weeks)).toBe(total(start.weeks) + 3);
    expect(now.weeks[9].debriefs).toBe(start.weeks[9].debriefs + 1);
    for (const c of now.nearly) expect([3, 4]).toContain(c.questions);
    for (const secret of [who.user.id, who.user.email, who.user.handle]) expect(res.text).not.toContain(secret);
  });
});

describe('API docs', () => {
  const open = (path: string, cookie = '') => request(app.getHttpServer()).get(path).set('cookie', cookie);
  it('open for admins with the short cookie only, and close when access is taken away', async () => {
    const paths = ['/api/docs', '/api/docs/', '/api/docs/swagger-ui-init.js', '/api/docs-json', '/api/docs-yaml', '/API/DOCS', '/api//docs'];
    for (const path of paths) expect((await open(path)).status, path).toBe(404);
    const res = await call('post', '/admin/docs-session', admin).expect(200);
    const header = String(res.headers['set-cookie']);
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/Path=\/api\/docs;/);
    const cookie = header.split(';')[0]!;
    expect((await open('/api/docs/', cookie)).text).toContain('swagger-ui');
    expect((await open('/api/docs/swagger-ui-init.js', cookie)).text).toContain('/api/admin/analytics');
    expect((await open('/api/docs-json', cookie)).status).toBe(404);

    // Neither token works in the other's place.
    await open('/api/docs/', `ih_docs=${admin.token}`).expect(404);
    await request(app.getHttpServer()).get('/api/admin/analytics').set('authorization', `Bearer ${cookie.split('=')[1]}`).expect(401);
    await setAdmin(db.prisma, admin.user.email, false);
    await open('/api/docs/', cookie).expect(404);
    await setAdmin(db.prisma, admin.user.email, true);
  });
});
