import { CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import type { Request } from 'express';
import { loadConfig } from '../common/config';
import { PrismaService } from '../prisma/prisma.service';

type AuthedRequest = Request & { user: User };

@Injectable()
export class SignedInGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = /^Bearer (.+)$/.exec(req.header('authorization') ?? '')?.[1];
    if (!token) throw new UnauthorizedException('Sign in to continue.');
    let id: string;
    try {
      id = (await this.jwt.verifyAsync<{ sub: string }>(token, { audience: 'access' })).sub;
    } catch {
      throw new UnauthorizedException('Sign in to continue.');
    }
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new UnauthorizedException('Sign in to continue.');
    req.user = user;
    return true;
  }
}

/** Reads isAdmin from the database on every request, so taking it away works at once. Others see a 404, not a locked door. */
@Injectable()
export class AdminGuard extends SignedInGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);
    if (!context.switchToHttp().getRequest<AuthedRequest>().user.isAdmin) throw new NotFoundException();
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<AuthedRequest>().user);

/** Auth routes set or read a cookie, so another site must not be able to post to them. Browsers always send Origin on POST. */
@Injectable()
export class OwnSiteGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const origin = req.header('origin');
    if (req.method !== 'GET' && origin && !loadConfig().webOrigins.includes(origin)) throw new ForbiddenException();
    return true;
  }
}
