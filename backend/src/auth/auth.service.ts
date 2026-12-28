import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { loadConfig } from '../common/config';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import type { LoginDto, RegisterDto, ResetDto } from './auth.dto';
import { LimiterService } from './limiter.service';
import { hashToken, type Issued, newToken, SessionsService } from './sessions.service';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const LOGIN = { limit: 10, window: 15 * MINUTE };
const MAILS = { limit: 3, window: HOUR };

const hashPassword = (password: string) => argon2.hash(password, { type: argon2.argon2id });
const isTaken = (e: unknown, field: string) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' && String(e.meta?.target).includes(field);

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);
  private readonly site = loadConfig().webOrigins[0]!;
  /** Checked when an account does not exist, so both cases take the same time. */
  private readonly decoy = hashPassword(newToken());

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
    private readonly limiter: LimiterService,
    private readonly mail: MailService,
  ) {}

  /** Answers the same whether or not the email has an account. The owner is told by email instead. */
  async register({ email, password, handle }: RegisterDto): Promise<void> {
    if (await this.prisma.user.findUnique({ where: { handle } })) throw new ConflictException('That handle is taken. Try another.');
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.prisma.user.create({ data: { email, passwordHash, handle } });
      this.background(this.sendVerification(user));
    } catch (error) {
      if (isTaken(error, 'handle')) throw new ConflictException('That handle is taken. Try another.');
      if (!isTaken(error, 'email')) throw error;
      this.background(this.sendLimited(email, {
        subject: 'You already have an Interview Hub account',
        text: `Someone tried to create an account with this email, but you already have one.\n\nSign in: ${this.site}/sign-in\nForgot your password? ${this.site}/forgot-password\n\nIf this was not you, there is nothing to do.`,
      }));
    }
  }

  async login({ email, password }: LoginDto): Promise<Issued> {
    if (!(await this.limiter.allow('login', email, LOGIN.limit, LOGIN.window)))
      throw new HttpException('Too many attempts. Wait 15 minutes, or reset your password.', HttpStatus.TOO_MANY_REQUESTS);
    const user = await this.prisma.user.findUnique({ where: { email } });
    const matches = await argon2.verify(user?.passwordHash ?? (await this.decoy), password);
    if (!user?.passwordHash || !matches) throw new UnauthorizedException('The email or password is wrong.');
    await this.limiter.clear('login', email);
    return this.sessions.start(user);
  }

  async verifyEmail(token: string): Promise<void> {
    const row = await this.prisma.emailVerificationToken.findUnique({ where: { tokenHash: hashToken(token) } });
    const now = new Date();
    const used = row && (await this.prisma.emailVerificationToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } }));
    if (!row || !used?.count) throw new BadRequestException('This link has expired or was already used.');
    await this.prisma.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
  }

  async resendVerification(user: User): Promise<void> {
    if (!user.emailVerifiedAt) await this.sendVerification(user);
  }

  /** Returns at once and works afterwards, so neither the answer nor its timing shows whether the account exists. */
  forgot(email: string): void {
    this.background((async () => {
      const user = await this.prisma.user.findUnique({ where: { email } });
      if (!user) return;
      const token = newToken();
      await this.sendLimited(email, {
        subject: 'Reset your Interview Hub password',
        text: `Choose a new password: ${this.site}/reset-password#token=${token}\n\nThe link works once, for one hour. If you did not ask for it, ignore this email.`,
      }, () => this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + HOUR) } }));
    })());
  }

  async reset({ token, password }: ResetDto): Promise<void> {
    const passwordHash = await hashPassword(password);
    const now = new Date();
    const email = await this.prisma.$transaction(async (tx) => {
      const row = await tx.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
      const used = row && (await tx.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } }));
      if (!row || !used?.count) throw new BadRequestException('This link has expired or was already used.');
      const { userId } = row;
      // Receiving the link proves the address is theirs. Every other link and sign-in stops working.
      await tx.user.update({ where: { id: userId }, data: { passwordHash, emailVerifiedAt: row.user.emailVerifiedAt ?? now } });
      await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
      return row.user.email;
    });
    await this.limiter.clear('login', email);
  }

  async updateHandle(user: User, handle: string): Promise<User> {
    try {
      return await this.prisma.user.update({ where: { id: user.id }, data: { handle } });
    } catch (error) {
      if (isTaken(error, 'handle')) throw new ConflictException('That handle is taken. Try another.');
      throw error;
    }
  }

  private async sendVerification(user: User): Promise<void> {
    const token = newToken();
    await this.sendLimited(user.email, {
      subject: 'Confirm your email for Interview Hub',
      text: `Confirm your email: ${this.site}/verify-email#token=${token}\n\nThe link works once, for 24 hours. If you did not create this account, ignore this email.`,
    }, () => this.prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 24 * HOUR) } }));
  }

  /** Nobody can use the site to flood an inbox. */
  private async sendLimited(to: string, mail: { subject: string; text: string }, before?: () => Promise<unknown>): Promise<void> {
    if (!(await this.limiter.allow('mail', to, MAILS.limit, MAILS.window))) return;
    await before?.();
    await this.mail.send({ to, ...mail });
  }

  private background(work: Promise<void>): void {
    work.catch((error: unknown) => this.log.error(error));
  }
}
