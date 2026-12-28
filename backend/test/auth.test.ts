import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { seed } from '../seed/seed';
import { AppModule } from '../src/app.module';
import { configure } from '../src/app.setup';
import { checkClaims, type GoogleClaims, GoogleService, safeNext } from '../src/auth/google.service';
import { hashToken } from '../src/auth/sessions.service';
import { loadConfig } from '../src/common/config';
import { type Mail, MailService } from '../src/mail/mail.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { testDatabase } from './database';

const KEY = 'test-internal-key-0123456789';
const SITE = 'http://localhost:3000';
const PASSWORD = 'correct horse battery';
let db: Awaited<ReturnType<typeof testDatabase>>;
let app: NestExpressApplication;
const outbox: Mail[] = [];
let googleReply: Partial<GoogleClaims> = {};

const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, token?: string) => {
  const r = request(app.getHttpServer())[method](`/api${path}`).set('x-internal-key', KEY);
  return token ? r.set('authorization', `Bearer ${token}`) : r;
};
const post = (path: string, body: object = {}, token?: string) => call('post', path, token).send(body);
const cookieOf = (res: request.Response, name = 'ih_refresh') =>
  ((res.headers['set-cookie'] ?? []) as unknown as string[]).find((c) => c.startsWith(`${name}=`))?.split(';')[0] ?? '';
const mailTo = (email: string, subject: RegExp) => vi.waitFor(() => {
  const mail = outbox.findLast((m) => m.to === email && subject.test(m.subject));
  if (!mail) throw new Error(`No mail to ${email}`);
  return mail;
});
const linkToken = (mail: Mail) => /#token=([\w-]+)/.exec(mail.text)![1]!;
const user = (email: string) => db.prisma.user.findUniqueOrThrow({ where: { email } });

async function join(name: string) {
  const email = `${name}@example.com`;
  await post('/auth/register', { email, password: PASSWORD, handle: name }).expect(200);
  const res = await post('/auth/login', { email, password: PASSWORD }).expect(200);
  return { email, token: res.body.accessToken as string, cookie: cookieOf(res), res };
}

beforeAll(async () => {
  Object.assign(process.env, {
    INTERNAL_API_KEY: KEY, RATE_LIMIT_PER_MINUTE: '1000', JWT_SECRET: 'test-secret-test-secret-test-secret', WEB_ORIGIN: SITE,
    API_PUBLIC_URL: 'http://localhost:4000/api', GOOGLE_CLIENT_ID: 'client-id', GOOGLE_CLIENT_SECRET: 'client-secret',
  });
  db = await testDatabase('auth');
  await seed(db.prisma);
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue(db.prisma)
    .overrideProvider(MailService).useValue({ send: async (m: Mail) => void outbox.push(m) })
    .compile();
  app = configure(module.createNestApplication<NestExpressApplication>(), loadConfig());
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await db?.close();
});

describe('register and sign in', () => {
  it('stores an argon2id hash and signs in', async () => {
    const { email, res } = await join('asha');
    expect((await user(email)).passwordHash).toMatch(/^\$argon2id\$/);
    expect(res.body.expiresIn).toBe(900);
    expect(res.body.user).toEqual({ email, handle: 'asha', emailVerified: false, hasPassword: true, googleLinked: false, isAdmin: false });
    expect(res.headers['cache-control']).toBe('no-store');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\/api\/auth;/);
  });

  it('does not reveal that an email is registered', async () => {
    await join('bina');
    const fresh = await post('/auth/register', { email: 'new@example.com', password: PASSWORD, handle: 'newperson' });
    const taken = await post('/auth/register', { email: 'BINA@example.com ', password: PASSWORD, handle: 'someoneelse' });
    expect([taken.status, taken.body]).toEqual([fresh.status, fresh.body]);
    await mailTo('bina@example.com', /already have/);
    const wrong = await post('/auth/login', { email: 'bina@example.com', password: 'wrong' });
    const nobody = await post('/auth/login', { email: 'nobody@example.com', password: 'wrong' });
    expect([wrong.status, wrong.body.message]).toEqual([nobody.status, nobody.body.message]);
  });

  it('cannot be used to become an admin', async () => {
    await post('/auth/register', { email: 'sly@example.com', password: PASSWORD, handle: 'sly', isAdmin: true, emailVerifiedAt: new Date() }).expect(200);
    expect(await user('sly@example.com')).toMatchObject({ isAdmin: false, emailVerifiedAt: null });
  });

  it('rejects weak passwords, bad handles and taken handles', async () => {
    await post('/auth/register', { email: 'c@example.com', password: 'short', handle: 'cee' }).expect(400);
    await post('/auth/register', { email: 'c@example.com', password: PASSWORD, handle: 'a b' }).expect(400);
    await post('/auth/register', { email: 'c@example.com', password: PASSWORD, handle: 'ASHA' }).expect(409);
  });

  it('limits attempts per account, whatever the address they come from', async () => {
    await join('dev');
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await post('/auth/login', { email: 'dev@example.com', password: 'wrong' })).status);
    expect(codes).toEqual([...Array(10).fill(401), 429]);
    await post('/auth/login', { email: 'dev@example.com', password: PASSWORD }).expect(429);
    await post('/auth/login', { email: 'asha@example.com', password: PASSWORD }).expect(200);
  });

  it('limits attempts per address', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 11; i++)
      codes.push((await request(app.getHttpServer()).post('/api/auth/login').send({ email: `x${i}@example.com`, password: 'wrong' })).status);
    expect(codes).toEqual([...Array(10).fill(401), 429]);
  });

  it('refuses posts from other sites', async () => {
    await post('/auth/login', { email: 'asha@example.com', password: PASSWORD }).set('origin', 'https://evil.example').expect(403);
    await post('/auth/login', { email: 'asha@example.com', password: PASSWORD }).set('origin', SITE).expect(200);
  });
});

describe('sessions', () => {
  const refresh = (cookie: string) => post('/auth/refresh').set('cookie', cookie);

  it('rotates, keeps the original end date and stores only hashes', async () => {
    const { cookie } = await join('esha');
    const next = await refresh(cookie).expect(200);
    expect(cookieOf(next)).not.toBe(cookie);
    const { id } = await user('esha@example.com');
    const rows = await db.prisma.refreshToken.findMany({ where: { userId: id } });
    expect(rows).toHaveLength(2);
    expect(rows[0]!.expiresAt).toEqual(rows[1]!.expiresAt);
    expect(rows.map((r) => r.tokenHash)).toContain(hashToken(cookie.split('=')[1]!));
    await call('get', '/me', next.body.accessToken).expect(200);
  });

  it('a copied token used later ends the whole sign-in', async () => {
    const { cookie } = await join('farah');
    const next = cookieOf(await refresh(cookie).expect(200));
    await db.prisma.refreshToken.updateMany({ where: { tokenHash: hashToken(cookie.split('=')[1]!) }, data: { usedAt: new Date(Date.now() - 60_000) } });
    await refresh(cookie).expect(401);
    await refresh(next).expect(401);
  });

  it('two tabs refreshing together both stay signed in', async () => {
    const { cookie } = await join('gita');
    const both = await Promise.all([refresh(cookie), refresh(cookie)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
  });

  it('signing out ends it', async () => {
    const { cookie } = await join('hari');
    await post('/auth/logout').set('cookie', cookie).expect(200);
    await refresh(cookie).expect(401);
  });

  it('rejects missing, forged and wrong-purpose tokens', async () => {
    await call('get', '/me').expect(401);
    await call('get', '/me', 'eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4IiwiYXVkIjoiYWNjZXNzIn0.').expect(401);
    const start = await call('get', '/auth/google');
    await call('get', '/me', cookieOf(start, 'ih_google').split('=')[1]).expect(401);
  });
});

describe('email links', () => {
  it('confirms an email once', async () => {
    const { email } = await join('indu');
    const token = linkToken(await mailTo(email, /Confirm/));
    await post('/auth/verify-email', { token }).expect(200);
    expect((await user(email)).emailVerifiedAt).not.toBeNull();
    await post('/auth/verify-email', { token }).expect(400);
  });

  it('forgot answers the same for everyone, and mails only real accounts', async () => {
    const { email } = await join('jaya');
    const real = await post('/auth/forgot', { email });
    const fake = await post('/auth/forgot', { email: 'ghost@example.com' });
    expect([real.status, real.body]).toEqual([fake.status, fake.body]);
    await mailTo(email, /Reset/);
    expect(outbox.some((m) => m.to === 'ghost@example.com')).toBe(false);
  });

  it('a reset works once and ends every sign-in', async () => {
    const { email, cookie } = await join('kiran');
    await post('/auth/forgot', { email });
    const token = linkToken(await mailTo(email, /Reset/));
    await post('/auth/reset', { token, password: 'a brand new password' }).expect(200);
    await post('/auth/reset', { token, password: 'another new password' }).expect(400);
    await post('/auth/refresh').set('cookie', cookie).expect(401);
    await post('/auth/login', { email, password: PASSWORD }).expect(401);
    await post('/auth/login', { email, password: 'a brand new password' }).expect(200);
  });

  it('expired links fail, and an inbox cannot be flooded', async () => {
    const { email } = await join('lata');
    const attempts = () => db.prisma.rateEvent.count({ where: { kind: 'mail', keyHash: hashToken(email) } });
    for (let i = 0; i < 6; i++) await post('/auth/forgot', { email });
    await vi.waitFor(async () => expect(await attempts()).toBe(7), 5000); // sign-up sent one as well
    const token = linkToken(await mailTo(email, /Reset/));
    await new Promise((r) => setTimeout(r, 300));
    // Overlapping requests may stop it early, but never let a fourth through.
    const sent = outbox.filter((m) => m.to === email).length;
    expect(sent).toBeGreaterThanOrEqual(2);
    expect(sent).toBeLessThanOrEqual(3);
    await db.prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(0) } });
    await post('/auth/reset', { token, password: 'a brand new password' }).expect(400);
  });
});

describe('Google', () => {
  beforeAll(() => {
    vi.spyOn(app.get(GoogleService), 'exchange').mockImplementation(async () =>
      ({ iss: 'https://accounts.google.com', aud: 'client-id', exp: Date.now() / 1000 + 60, sub: 'none', email_verified: true, ...googleReply }) as GoogleClaims);
  });

  async function google(claims: Partial<GoogleClaims>, opts: { next?: string; state?: string; nonce?: string } = {}) {
    const start = await call('get', `/auth/google?next=${encodeURIComponent(opts.next ?? '/me/saved')}`).expect(302);
    const url = new URL(start.headers.location!);
    googleReply = { nonce: opts.nonce ?? url.searchParams.get('nonce')!, ...claims };
    const res = await call('get', `/auth/google/callback?code=abc&state=${opts.state ?? url.searchParams.get('state')}`).set('cookie', cookieOf(start, 'ih_google')).expect(302);
    return { url, to: res.headers.location!.replace(SITE, ''), cookie: cookieOf(res) };
  }

  it('asks Google with PKCE, state and nonce', async () => {
    const { url } = await google({ sub: 'g-1', email: 'first@gmail.com' });
    expect(url.origin).toBe('https://accounts.google.com');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ code_challenge_method: 'S256', response_type: 'code', redirect_uri: 'http://localhost:4000/api/auth/google/callback' });
  });

  it('creates a verified account whose handle does not give away the email', async () => {
    const { to, cookie } = await google({ sub: 'g-2', email: 'Meera.Nair@gmail.com' });
    expect(to).toBe('/signed-in?next=%2Fme%2Fsaved');
    const u = await user('meera.nair@gmail.com');
    expect(u).toMatchObject({ googleId: 'g-2', passwordHash: null });
    expect(u.emailVerifiedAt).not.toBeNull();
    expect(u.handle).toMatch(/^candidate_[0-9a-f]{8}$/);
    expect((await post('/auth/refresh').set('cookie', cookie).expect(200)).body.user.googleLinked).toBe(true);
    await post('/auth/login', { email: 'meera.nair@gmail.com', password: '' }).expect(400);
    await post('/auth/login', { email: 'meera.nair@gmail.com', password: 'anything' }).expect(401);
  });

  it('recognises a returning person by Google id, even after their email changes', async () => {
    await google({ sub: 'g-2', email: 'changed@gmail.com' });
    expect(await db.prisma.user.count({ where: { googleId: 'g-2' } })).toBe(1);
    expect(await db.prisma.user.count({ where: { email: 'changed@gmail.com' } })).toBe(0);
  });

  it('links to a confirmed account and keeps its password', async () => {
    await post('/auth/register', { email: 'nila@gmail.com', password: PASSWORD, handle: 'nila' });
    await db.prisma.user.update({ where: { email: 'nila@gmail.com' }, data: { emailVerifiedAt: new Date() } });
    await google({ sub: 'g-3', email: 'nila@gmail.com' });
    expect((await user('nila@gmail.com')).googleId).toBe('g-3');
    await post('/auth/login', { email: 'nila@gmail.com', password: PASSWORD }).expect(200);
  });

  it('a stranger who registered your email first is locked out when you arrive', async () => {
    await post('/auth/register', { email: 'victim@gmail.com', password: PASSWORD, handle: 'attacker' });
    const attacker = cookieOf(await post('/auth/login', { email: 'victim@gmail.com', password: PASSWORD }).expect(200));
    await google({ sub: 'g-4', email: 'victim@gmail.com' });
    await post('/auth/login', { email: 'victim@gmail.com', password: PASSWORD }).expect(401);
    await post('/auth/refresh').set('cookie', attacker).expect(401);
  });

  it('does not take over accounts at addresses Google does not run', async () => {
    const { email } = await join('omkar');
    expect((await google({ sub: 'g-5', email })).to).toBe('/sign-in?error=use_password');
    expect((await user(email)).googleId).toBeNull();
  });

  it('refuses unverified emails, forged state, wrong nonce and cancelled attempts', async () => {
    expect((await google({ sub: 'g-6', email: 'p@gmail.com', email_verified: false })).to).toBe('/sign-in?error=google_email');
    expect((await google({ sub: 'g-6', email: 'p@gmail.com' }, { state: 'forged' })).to).toBe('/sign-in?error=google');
    expect((await google({ sub: 'g-6', email: 'p@gmail.com' }, { nonce: 'other' })).to).toBe('/sign-in?error=google');
    expect((await call('get', '/auth/google/callback?error=access_denied').expect(302)).headers.location).toContain('error=google_cancelled');
    expect((await call('get', '/auth/google/callback?code=a&state=b').expect(302)).headers.location).toContain('error=google');
    expect(await db.prisma.user.count({ where: { googleId: 'g-6' } })).toBe(0);
  });

  it('checks who the token is from, who it is for and when it ends', () => {
    const good: GoogleClaims = { iss: 'https://accounts.google.com', aud: 'me', exp: 2000, nonce: 'n', sub: 's' };
    expect(() => checkClaims(good, 'me', 'n', 1_000_000)).not.toThrow();
    for (const bad of [{ iss: 'https://evil.example' }, { aud: 'other' }, { exp: 999 }, { nonce: undefined }, { sub: '' }])
      expect(() => checkClaims({ ...good, ...bad }, 'me', 'n', 1_000_000)).toThrow();
  });

  it('only returns people to pages on this site', () => {
    expect(safeNext('/company/razorpay?x=1')).toBe('/company/razorpay?x=1');
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', '', undefined, ['/a']]) expect(safeNext(bad)).toBe('/me/interviews');
  });
});

describe('tracker', () => {
  const interview = { companyName: 'razorpay', roleTitle: 'Backend engineer', roundType: 'SYSTEM_DESIGN', scheduledAt: '2027-01-06T05:30:00.000Z' };

  it('adds, edits and links to the company page', async () => {
    const { token } = await join('pooja');
    const { body } = await post('/tracks', interview, token).expect(201);
    expect(body).toMatchObject({ ...interview, companySlug: 'razorpay', state: 'scheduled', outcome: null });
    await call('patch', `/tracks/${body.id}`, token).send({ state: 'done', outcome: 'waiting', companyName: null }).expect(200);
    const cleared = await call('patch', `/tracks/${body.id}`, token).send({ outcome: null }).expect(200);
    expect(cleared.body).toMatchObject({ companyName: 'razorpay', state: 'done', outcome: null });
    expect((await post('/tracks', { ...interview, companyName: 'Porter' }, token)).body.companySlug).toBeNull();
    await post('/tracks', { ...interview, scheduledAt: 'soon' }, token).expect(400);
    await call('patch', `/tracks/${body.id}`, token).send({ state: 'nope' }).expect(400);
  });

  it('is private to its owner', async () => {
    const [a, b] = [await join('qadir'), await join('ravi')];
    const { body } = await post('/tracks', interview, a.token);
    await call('patch', `/tracks/${body.id}`, b.token).send({ state: 'cancelled' }).expect(404);
    expect((await call('get', '/tracks', b.token)).body).toEqual([]);
    await call('get', '/tracks').expect(401);
  });
});

describe('saved questions', () => {
  it('saves once, lists newest first, removes, and hides removed questions', async () => {
    const { token } = await join('sana');
    const [q1, q2] = (await call('get', '/questions')).body.items;
    for (const id of [q1.id, q2.id, q1.id]) await post('/saved', { questionId: id }, token).expect(200);
    const list = async () => (await call('get', '/saved', token).expect(200)).body.map((q: { id: string }) => q.id);
    expect(await list()).toEqual([q2.id, q1.id]);
    await call('delete', `/saved/${q2.id}`, token).expect(200);
    await db.prisma.question.update({ where: { id: q1.id }, data: { status: 'REMOVED' } });
    expect(await list()).toEqual([]);
    await post('/saved', { questionId: q1.id }, token).expect(404);
    await post('/saved', { questionId: q1.id }).expect(401);
  });
});

it('changes the handle, but not to a taken one', async () => {
  const { token } = await join('tara');
  expect((await call('patch', '/me', token).send({ handle: 'Tara_2' }).expect(200)).body.handle).toBe('tara_2');
  await call('patch', '/me', token).send({ handle: 'asha' }).expect(409);
});
