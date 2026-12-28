import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { MeDto, SessionDto } from './auth.dto';

export const ACCESS_SECONDS = 15 * 60;
export const REFRESH_MS = 30 * 86_400_000;
/** Two tabs can refresh with the same cookie at once. That is not theft. */
const REUSE_GRACE_MS = 10_000;

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (raw: string) => createHash('sha256').update(raw).digest('hex');

export const toMe = (u: User): MeDto => ({
  email: u.email, handle: u.handle, emailVerified: u.emailVerifiedAt !== null,
  hasPassword: u.passwordHash !== null, googleLinked: u.googleId !== null, isAdmin: u.isAdmin,
});

export interface Issued { session: SessionDto; refreshToken: string; expiresAt: Date }

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  start(user: User): Promise<Issued> {
    return this.issue(user, randomUUID(), new Date(Date.now() + REFRESH_MS));
  }

  /** Each refresh token works once. Using an old one again means it was copied, so the whole sign-in ends. */
  async rotate(raw: string): Promise<Issued> {
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(raw) }, include: { user: true } });
    if (!token || token.revokedAt || token.expiresAt < new Date()) throw new UnauthorizedException('Sign in again.');
    const claimed = await this.prisma.refreshToken.updateMany({ where: { id: token.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count === 0) {
      const { usedAt } = await this.prisma.refreshToken.findUniqueOrThrow({ where: { id: token.id } });
      if (Date.now() - usedAt!.getTime() > REUSE_GRACE_MS) {
        await this.revokeFamily(token.familyId);
        throw new UnauthorizedException('Sign in again.');
      }
    }
    // The end date carries over: 30 days from signing in, not from the last visit.
    const issued = await this.issue(token.user, token.familyId, token.expiresAt);
    // Signing out in another tab may have happened while this ran.
    if (await this.prisma.refreshToken.count({ where: { familyId: token.familyId, revokedAt: { not: null } } })) {
      await this.revokeFamily(token.familyId);
      throw new UnauthorizedException('Sign in again.');
    }
    return issued;
  }

  async end(raw: string): Promise<void> {
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(raw) } });
    if (token) await this.revokeFamily(token.familyId);
  }

  private async revokeFamily(familyId: string) {
    await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async issue(user: User, familyId: string, expiresAt: Date): Promise<Issued> {
    const refreshToken = newToken();
    await this.prisma.refreshToken.create({ data: { userId: user.id, familyId, tokenHash: hashToken(refreshToken), expiresAt } });
    const accessToken = await this.jwt.signAsync({}, { subject: user.id, audience: 'access', expiresIn: ACCESS_SECONDS });
    return { session: { accessToken, expiresIn: ACCESS_SECONDS, user: toMe(user) }, refreshToken, expiresAt };
  }
}
