import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import { loadConfig } from '../common/config';
import { PrismaService } from '../prisma/prisma.service';

export type GoogleFailure = 'google' | 'google_cancelled' | 'google_email' | 'use_password';
export class GoogleError extends Error {
  constructor(readonly code: GoogleFailure, detail: string = code) { super(detail); }
}

export interface GoogleClaims {
  iss: string; aud: string; exp: number; nonce?: string;
  sub: string; email?: string; email_verified?: boolean; hd?: string;
}
interface Handshake { state: string; verifier: string; nonce: string; next: string }

/** Only paths on our own site, so the sign-in link cannot be used to send people elsewhere. */
export const safeNext = (next: unknown): string =>
  typeof next === 'string' && next.length < 300 && /^\/(?![/\\])[\w\-./?=&%+]*$/.test(next) ? next : '/me/interviews';

/** Throws unless the token was made by Google, for this app, for this sign-in attempt. */
export function checkClaims(c: GoogleClaims, clientId: string, nonce: string, now = Date.now()): void {
  if (c.iss !== 'https://accounts.google.com' && c.iss !== 'accounts.google.com') throw new GoogleError('google', 'issuer');
  if (c.aud !== clientId) throw new GoogleError('google', 'audience');
  if (!(c.exp * 1000 > now)) throw new GoogleError('google', 'expired');
  if (c.nonce !== nonce) throw new GoogleError('google', 'nonce');
  if (!c.sub) throw new GoogleError('google', 'subject');
}

@Injectable()
export class GoogleService {
  private readonly log = new Logger(GoogleService.name);
  private readonly config = loadConfig();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  get enabled(): boolean {
    return this.config.google !== null;
  }

  private get redirectUri() {
    return `${this.config.apiUrl}/auth/google/callback`;
  }

  /** Where to send the browser, and a signed cookie that ties the reply to this browser. */
  async begin(next: unknown): Promise<{ url: string; cookie: string }> {
    const random = () => randomBytes(32).toString('base64url');
    const handshake: Handshake = { state: random(), verifier: random(), nonce: random(), next: safeNext(next) };
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: this.config.google!.clientId, redirect_uri: this.redirectUri, response_type: 'code', scope: 'openid email',
      state: handshake.state, nonce: handshake.nonce, prompt: 'select_account',
      code_challenge: createHash('sha256').update(handshake.verifier).digest('base64url'), code_challenge_method: 'S256',
    }).toString();
    return { url: url.toString(), cookie: await this.jwt.signAsync(handshake, { audience: 'google', expiresIn: 600 }) };
  }

  async finish(query: { code?: unknown; state?: unknown; error?: unknown }, cookie: string | undefined): Promise<{ user: User; next: string }> {
    if (query.error) throw new GoogleError('google_cancelled');
    if (typeof query.code !== 'string' || typeof query.state !== 'string' || !cookie) throw new GoogleError('google', 'missing parameters');
    let handshake: Handshake;
    try {
      handshake = await this.jwt.verifyAsync<Handshake>(cookie, { audience: 'google' });
    } catch {
      throw new GoogleError('google', 'handshake expired');
    }
    const a = Buffer.from(handshake.state);
    const b = Buffer.from(query.state);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new GoogleError('google', 'state');
    const claims = await this.exchange(query.code, handshake.verifier);
    checkClaims(claims, this.config.google!.clientId, handshake.nonce);
    return { user: await this.findOrCreate(claims), next: handshake.next };
  }

  /**
   * The ID token comes straight from Google over TLS in reply to our client secret, so its signature need not be
   * checked (OpenID Connect Core 3.1.3.7). Never decode a token that came through the browser this way.
   */
  async exchange(code: string, verifier: string): Promise<GoogleClaims> {
    const { clientId, clientSecret } = this.config.google!;
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: this.redirectUri, grant_type: 'authorization_code', code_verifier: verifier }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json()) as { id_token?: string; error?: string };
    if (!res.ok || !body.id_token) {
      this.log.warn(`Google token exchange failed: ${res.status} ${body.error ?? ''}`);
      throw new GoogleError('google', 'exchange');
    }
    return JSON.parse(Buffer.from(body.id_token.split('.')[1]!, 'base64url').toString()) as GoogleClaims;
  }

  async findOrCreate(claims: GoogleClaims): Promise<User> {
    const known = await this.prisma.user.findUnique({ where: { googleId: claims.sub } });
    if (known) return known;
    const email = claims.email?.trim().toLowerCase();
    if (!email || claims.email_verified !== true) throw new GoogleError('google_email');

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) return this.link(existing, claims);
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        // A neutral handle: one made from the email would show part of it.
        return await this.prisma.user.create({
          data: { email, googleId: claims.sub, emailVerifiedAt: new Date(), handle: `candidate_${randomBytes(4).toString('hex')}` },
        });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
        // A double click may have created it already. Otherwise the handle clashed: try another.
        const raced = await this.prisma.user.findUnique({ where: { googleId: claims.sub } });
        if (raced) return raced;
      }
    }
    throw new GoogleError('google', 'no free handle');
  }

  private async link(user: User, claims: GoogleClaims): Promise<User> {
    // Google only vouches for who owns an address today when it runs the mailbox.
    const runsMailbox = user.email.endsWith('@gmail.com') || Boolean(claims.hd);
    if (user.googleId || !runsMailbox) throw new GoogleError('use_password');
    if (user.emailVerifiedAt) return this.prisma.user.update({ where: { id: user.id }, data: { googleId: claims.sub } });
    // Nobody proved they own this address, so whoever set the password may be a stranger. Drop it and every sign-in.
    const now = new Date();
    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { googleId: claims.sub, emailVerifiedAt: now, passwordHash: null } }),
      this.prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now } }),
      this.prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } }),
      this.prisma.emailVerificationToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } }),
    ]);
    return updated;
  }
}
