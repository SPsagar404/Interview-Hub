import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { User } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seed } from '../seed/seed';
import { AppModule } from '../src/app.module';
import { configure, openApiDocument } from '../src/app.setup';
import { setAdmin } from '../src/auth/admin-access';
import { SessionsService } from '../src/auth/sessions.service';
import { SiteService } from '../src/common/site.service';
import { loadConfig } from '../src/common/config';
import { MailService } from '../src/mail/mail.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { ClassificationService, type Labels } from '../src/questions/classification.service';
import { testDatabase } from './database';

const KEY = 'test-internal-key-0123456789';
let db: Awaited<ReturnType<typeof testDatabase>>;
let app: NestExpressApplication;
let admin: Person;
interface Person { user: User; token: string }

const call = (method: 'get' | 'post' | 'patch', path: string, who?: Person) => {
  const r = request(app.getHttpServer())[method](`/api${path}`).set('x-internal-key', KEY);
  return who ? r.set('authorization', `Bearer ${who.token}`) : r;
};
async function person(handle: string, data: Partial<User> = {}): Promise<Person> {
  const user = await db.prisma.user.create({ data: { email: `${handle}@example.com`, handle, emailVerifiedAt: new Date(), ...data } });
  return { user, token: (await app.get(SessionsService).start(user)).session.accessToken };
}
const month = new Date().toISOString().slice(0, 7);
const debrief = (over: object = {}) => ({
  companyName: 'razorpay', roleTitle: 'Backend engineer', roundType: 'SYSTEM_DESIGN', askedMonth: month, aiPolicy: 'PROHIBITED',
  questions: ['How would you design a refund ledger that never double pays?'], notes: 'Private: interviewer was kind.', durationMin: 60, ...over,
});
const send = async (who: Person, over: object = {}) => (await call('post', '/debriefs', who).send(debrief(over)).expect(201)).body.id as string;
const decide = (id: string, body: object, who = admin) => call('post', `/admin/moderation/${id}/decide`, who).send(body);
const accept = (over: object = {}) => ({ decision: 'accept', companyName: 'Razorpay', roundType: 'SYSTEM_DESIGN', tier: 'REPORTED', questions: [{ index: 0 }], ...over });

beforeAll(async () => {
  Object.assign(process.env, { INTERNAL_API_KEY: KEY, RATE_LIMIT_PER_MINUTE: '1000', JWT_SECRET: 'test-secret-test-secret-test-secret' });
  db = await testDatabase('debriefs');
  await seed(db.prisma);
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue(db.prisma)
    .overrideProvider(SiteService).useValue({ refresh: async () => true })
    .overrideProvider(MailService).useValue({ send: async () => undefined })
    .compile();
  app = configure(module.createNestApplication<NestExpressApplication>(), loadConfig());
  await app.init();
  admin = await person('boss', { isAdmin: true });
});
afterAll(async () => {
  await app?.close();
  await db?.close();
});

describe('sending a debrief', () => {
  it('needs an account with a confirmed email', async () => {
    await call('post', '/debriefs').send(debrief()).expect(401);
    const res = await call('post', '/debriefs', await person('unconfirmed', { emailVerifiedAt: null })).send(debrief()).expect(403);
    expect(res.body.message).toMatch(/Confirm your email/);
  });

  it('checks the month, the questions and suspended accounts', async () => {
    const who = await person('checks');
    await call('post', '/debriefs', who).send(debrief({ askedMonth: '2099-01' })).expect(422);
    await call('post', '/debriefs', who).send(debrief({ askedMonth: '2001-01' })).expect(422);
    await call('post', '/debriefs', who).send(debrief({ questions: [] })).expect(400);
    await call('post', '/debriefs', who).send(debrief({ questions: ['Too short'] })).expect(400);
    await call('post', '/debriefs', who).send(debrief({ questions: 'not a list of questions' })).expect(400);
    expect(await db.prisma.debrief.count({ where: { userId: who.user.id } })).toBe(0);
    await db.prisma.contributor.create({ data: { userId: who.user.id, suspended: true } }); // refused debriefs leave no trace
    await call('post', '/debriefs', who).send(debrief()).expect(403);
  });

  it('stops at 10 a day', async () => {
    const who = await person('eager');
    for (let i = 0; i < 10; i++) await send(who);
    await call('post', '/debriefs', who).send(debrief()).expect(429);
    await db.prisma.debrief.updateMany({ where: { userId: who.user.id }, data: { state: 'rejected' } });
  });

  it('belongs to one tracked interview, which must be your own', async () => {
    const who = await person('tracker');
    const track = (await call('post', '/tracks', who).send({ companyName: 'Zoho', roleTitle: 'QA', roundType: 'DOMAIN', scheduledAt: '2026-12-01T10:00:00Z' }).expect(201)).body;
    expect(track.debriefed).toBe(false);
    await call('post', '/debriefs', await person('nosy')).send(debrief({ trackId: track.id })).expect(409);
    const id = await send(who, { trackId: track.id });
    expect((await call('get', '/tracks', who)).body[0].debriefed).toBe(true);
    await call('post', '/debriefs', who).send(debrief({ trackId: track.id })).expect(409);
    await decide(id, { decision: 'reject', reason: 'Please add the questions.' }).expect(200);
    expect((await call('get', '/tracks', who)).body[0].debriefed).toBe(false); // can be sent again
  });
});

describe('admin access', () => {
  it('is a 404 for everyone else, and a 401 when signed out', async () => {
    const who = await person('ordinary');
    for (const path of ['queue', 'options']) {
      await call('get', `/admin/moderation/${path}`).expect(401);
      await call('get', `/admin/moderation/${path}`, who).expect(404);
    }
    const id = await send(who);
    await decide(id, accept(), who).expect(404);
    expect((await db.prisma.debrief.findUniqueOrThrow({ where: { id } })).state).toBe('pending');
    await decide(id, { decision: 'reject', reason: 'Clean up' }).expect(200);
  });

  it('cannot be gained through the API', async () => {
    const who = await person('climber');
    await call('patch', '/me', who).send({ handle: 'climber2', isAdmin: true }).expect(200);
    expect((await db.prisma.user.findUniqueOrThrow({ where: { id: who.user.id } })).isAdmin).toBe(false);
  });

  it('is granted from the command line to confirmed accounts only, and taking it away works at once', async () => {
    const who = await person('promoted', { emailVerifiedAt: null });
    await expect(setAdmin(db.prisma, who.user.email, true)).rejects.toThrow(/not confirmed/);
    await expect(setAdmin(db.prisma, 'nobody@example.com', true)).rejects.toThrow(/No account/);
    await db.prisma.user.update({ where: { id: who.user.id }, data: { emailVerifiedAt: new Date() } });
    await setAdmin(db.prisma, ' Promoted@Example.com ', true);
    await call('get', '/admin/moderation/queue', who).expect(200);
    await setAdmin(db.prisma, who.user.email, false);
    await call('get', '/admin/moderation/queue', who).expect(404);
  });
});

describe('review', () => {
  it('lists the oldest first with a due time, a company match and known questions', async () => {
    const who = await person('queued');
    const known = await db.prisma.question.findFirstOrThrow({ where: { company: { slug: 'razorpay' } } });
    const late = await send(who, { companyName: 'Brand New Labs' });
    const early = await send(who, { questions: [known.body.toUpperCase(), 'A question nobody has asked here before?'] });
    await db.prisma.debrief.update({ where: { id: early }, data: { submittedAt: new Date('2026-12-01T09:00:00Z') } });
    const { total, items } = (await call('get', '/admin/moderation/queue', admin).expect(200)).body;
    expect(total).toBe(2);
    expect(items.map((i: { id: string }) => i.id)).toEqual([early, late]);
    expect(items[0]).toMatchObject({ companyMatch: 'Razorpay', dueAt: '2026-12-03T09:00:00.000Z', own: false, notes: 'Private: interviewer was kind.' });
    expect(items[0].roleIds.length).toBeGreaterThan(0);
    expect(items[0].questions.map((q: { known: boolean }) => q.known)).toEqual([true, false]);
    expect(items[1].companyMatch).toBeNull();
    for (const id of [early, late]) await decide(id, { decision: 'reject', reason: 'Clean up' }).expect(200);
  });

  it('publishes the chosen questions exactly as written, once', async () => {
    const who = await person('author');
    const text = 'Walk me thru how UPI autopay retries work??  Dont skip failure cases.';
    const id = await send(who, { questions: ['Name of the interviewer was Someone Private.', text] });
    const category = await db.prisma.category.findFirstOrThrow();
    const before = await db.prisma.company.findUniqueOrThrow({ where: { slug: 'razorpay' } });
    const body = accept({ questions: [{ index: 1, categoryId: category.id, body: 'A tidier version' }] });
    const results = await Promise.all([decide(id, body), decide(id, body), decide(id, body)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    const [questionId] = results.find((r) => r.status === 200)!.body.questionIds;

    const q = (await call('get', `/questions/${questionId}`).expect(200)).body;
    expect(q).toMatchObject({ body: text, askedMonth: month, askedMonthPrecision: 'exact', verificationTier: 'REPORTED', roundType: 'SYSTEM_DESIGN', aiPolicy: 'PROHIBITED', timesReported: 1 });
    expect(q.category.slug).toBe(category.slug);
    expect(await db.prisma.question.count({ where: { body: { contains: 'Someone Private' } } })).toBe(0);
    expect((await db.prisma.company.findUniqueOrThrow({ where: { slug: 'razorpay' } })).coverageScore).toBe(before.coverageScore + 1);
    expect(await db.prisma.contributor.findUniqueOrThrow({ where: { userId: who.user.id } })).toMatchObject({ acceptedCount: 1, rejectedCount: 0 });

    const [mine] = (await call('get', '/me/contributions', who).expect(200)).body;
    expect(mine).toMatchObject({ state: 'accepted', questionCount: 2 });
    expect(mine.published.map((p: { id: string }) => p.id)).toEqual([questionId]);
    expect((await call('get', '/me/contributions', admin)).body).toEqual([]);
  });

  it('counts another person as a new report, but not the same person twice', async () => {
    const question = { questions: ['How do you keep settlement files consistent across banks?'] };
    const [one, two] = [await person('first'), await person('second')];
    const publish = async (who: Person, over = {}) => (await decide(await send(who, question), accept(over)).expect(200)).body.questionIds[0] as string;
    const id = await publish(one, { tier: 'UNCONFIRMED' });
    expect(await publish(one)).toBe(id);
    const get = () => db.prisma.question.findUniqueOrThrow({ where: { id }, include: { sources: true } });
    expect((await get()).timesReported).toBe(1);
    expect(await publish(two)).toBe(id);
    const after = await get();
    expect(after).toMatchObject({ timesReported: 2, verificationTier: 'REPORTED' }); // better evidence raises the tier
    expect(after.sources).toHaveLength(2);
    expect(await publish(await person('third'), { tier: 'UNCONFIRMED' })).toBe(id);
    expect((await get()).verificationTier).toBe('REPORTED'); // weaker evidence never lowers it
  });

  it('needs proof for Verified, and a confirmation for a new company', async () => {
    const id = await send(await person('newco'), { companyName: 'Kaveri & Sons' });
    await decide(id, accept({ tier: 'VERIFIED' })).expect(422);
    await decide(id, accept({ companyName: 'Kaveri & Sons' })).expect(422);
    await decide(id, accept({ questions: [{ index: 4 }] })).expect(422);
    await decide(id, accept({ questions: [] })).expect(400);
    await decide(id, { decision: 'reject' }).expect(400);
    await decide(id, accept({ companyName: 'Razorpay!', createCompany: true })).expect(409); // same address as one we have
    await decide(id, accept({ questions: [{ index: 0, categoryId: 'nope' }], companyName: 'Kaveri & Sons', createCompany: true })).expect(422);
    // Every refusal above undid itself.
    expect(await db.prisma.company.count({ where: { name: 'Kaveri & Sons' } })).toBe(0);
    expect((await db.prisma.debrief.findUniqueOrThrow({ where: { id } })).state).toBe('pending');
    await decide(id, accept({ companyName: 'Kaveri & Sons', createCompany: true, tier: 'VERIFIED', proofSeen: true })).expect(200);
    expect(await db.prisma.company.findUniqueOrThrow({ where: { slug: 'kaveri-and-sons' } })).toMatchObject({ coverageScore: 1 });
    await call('get', '/companies/kaveri-and-sons').expect(404); // rule 5: one question is not a page
  });

  it('shows the sender why it was rejected', async () => {
    const who = await person('sorry');
    await decide(await send(who), { decision: 'reject', reason: 'This names the interviewer.' }).expect(200);
    expect((await call('get', '/me/contributions', who)).body[0]).toMatchObject({ state: 'rejected', rejectReason: 'This names the interviewer.', published: [] });
  });

  it('accepts several debriefs for one company at the same moment', async () => {
    const people = await Promise.all(['p1x', 'p2x', 'p3x', 'p4x'].map((h) => person(h)));
    const shared = 'What happens when a webhook arrives twice at once?';
    const ids = await Promise.all(people.map((p, i) => send(p, { questions: i % 2 ? [shared, `Unique question number ${i} here?`] : [`Unique question number ${i} here?`, shared] })));
    const results = await Promise.all(ids.map((id) => decide(id, accept({ questions: [{ index: 0 }, { index: 1 }] }))));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    const company = await db.prisma.company.findUniqueOrThrow({ where: { slug: 'razorpay' } });
    expect(company.coverageScore).toBe(await db.prisma.question.count({ where: { companyId: company.id, status: { in: ['LIVE', 'ARCHIVED'] } } }));
    expect((await db.prisma.question.findFirstOrThrow({ where: { body: shared } })).timesReported).toBe(4);
  });
});

describe('rule 2: classification has no write path to the text', () => {
  it('ignores a body, and anything else that is not a label', async () => {
    const q = await db.prisma.question.create({ data: { body: 'Original words.', fingerprint: 'rule-2' } });
    const count = await db.prisma.question.count();
    const category = await db.prisma.category.findFirstOrThrow();
    const hostile = {
      categoryId: category.id, roundType: 'TAKE_HOME', aiPolicy: 'ALLOWED', tags: ['queues'], confidence: 0.9,
      body: 'Rewritten by a model', fingerprint: 'x', verificationTier: 'VERIFIED', status: 'REMOVED', timesReported: 99, approachNote: { create: { body: 'x' } },
    } as Labels;
    await app.get(ClassificationService).classify(q.id, hostile);
    expect(await db.prisma.question.findUniqueOrThrow({ where: { id: q.id } })).toEqual({
      ...q, categoryId: category.id, roundType: 'TAKE_HOME', aiPolicy: 'ALLOWED', tags: ['queues'], classifierConfidence: 0.9,
    });
    expect(await db.prisma.question.count()).toBe(count);
    await expect(app.get(ClassificationService).classify('no-such-id', hostile)).rejects.toThrow(); // never creates
  });

  it('only ever calls update on questions, with label fields', async () => {
    const calls: [string, unknown][] = [];
    const recorder = { question: new Proxy({}, { get: (_, method: string) => async (args: { data?: object }) => {
      calls.push([method, args.data && Object.keys(args.data).sort()]);
      return { categoryId: null, roundType: 'UNKNOWN', aiPolicy: 'UNKNOWN', tags: [], askedMonth: new Date() };
    } }) };
    await app.get(ClassificationService).classify('id', { categoryId: 'c', roundType: 'DOMAIN', aiPolicy: 'ALLOWED', tags: ['a'], confidence: 1, body: 'no' } as Labels, recorder as never);
    expect(calls).toEqual([
      ['findUniqueOrThrow', undefined],
      ['update', ['aiPolicy', 'categoryId', 'classifierConfidence', 'freshnessScore', 'roundType', 'tags']],
    ]);
  });

  it('does not overrule labels that are already there', async () => {
    const q = await db.prisma.question.create({ data: { body: 'Labelled.', fingerprint: 'rule-2b', roundType: 'DOMAIN', aiPolicy: 'EXPECTED', tags: ['kept'] } });
    await app.get(ClassificationService).classify(q.id, { roundType: 'TAKE_HOME', aiPolicy: 'ALLOWED', tags: ['new'], confidence: 0.2 });
    expect(await db.prisma.question.findUniqueOrThrow({ where: { id: q.id } })).toEqual(q);
  });
});

describe('debrief text', () => {
  it('cannot be changed after it is sent, even in the database', async () => {
    const id = await send(await person('frozen'));
    await expect(db.prisma.debrief.update({ where: { id }, data: { questions: ['Changed later, by someone else'] } })).rejects.toThrow(/write-once/);
    await expect(db.prisma.debrief.update({ where: { id }, data: { rawBody: 'Changed' } })).rejects.toThrow(/write-once/);
    await decide(id, { decision: 'reject', reason: 'Clean up' }).expect(200);
  });
});

describe('rule 3: nobody can get from a question to a person', () => {
  it('no public answer, and no review answer, holds anything that identifies the sender', async () => {
    const who = await person('secret_sender');
    const [questionId] = (await decide(await send(who, { questions: ['What would you ask before sharding a payments table?'] }), accept()).expect(200)).body.questionIds;
    await send(who);
    const contributor = await db.prisma.contributor.findUniqueOrThrow({ where: { userId: who.user.id } });
    const secrets = [who.user.id, who.user.email, who.user.handle, contributor.id];

    const paths = [
      `/questions/${questionId}`, '/questions?q=sharding', '/companies', '/companies/razorpay', '/companies/razorpay/roles/backend-engineer',
      '/roles', '/roles/backend-engineer', '/categories', '/trending', '/stats', '/sitemap',
    ];
    for (const path of paths) {
      const res = await call('get', path);
      if (path.startsWith('/questions')) expect(res.text).toContain('sharding');
      for (const secret of secrets) expect(res.text, path).not.toContain(secret);
      expect(res.text, path).not.toContain('Private: interviewer');
    }
    for (const path of ['queue', 'options']) {
      const res = await call('get', `/admin/moderation/${path}`, admin).expect(200);
      for (const secret of secrets) expect(res.text, path).not.toContain(secret);
    }
    // The time of sending would narrow it down, so only the day is public.
    expect((await call('get', `/questions/${questionId}`)).body.lastReportedAt).toMatch(/T00:00:00\.000Z$/);
  });

  it('no response in the contract has a field for it, outside the signed-in person’s own profile', async () => {
    const schemas = openApiDocument(app).components!.schemas as Record<string, { properties?: object }>;
    const leaks = Object.entries(schemas).flatMap(([name, s]) =>
      Object.keys(s.properties ?? {}).filter((f) => /email|handle|contributor|userid|author|sender(?!Accepted|Rejected)/i.test(f)).map((f) => `${name}.${f}`));
    // Sign-in forms and /me are about the caller. PersonDto is the admin account list, which holds nothing about questions.
    expect(Object.keys(schemas.PersonDto!.properties!).filter((f) => /question|debrief|contribution|count/i.test(f))).toEqual([]);
    expect(leaks.filter((l) => !/^(MeDto|UpdateMeDto|RegisterDto|LoginDto|EmailDto|PersonDto)\./.test(l))).toEqual([]);
  });
});
