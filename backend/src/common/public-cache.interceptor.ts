import { CallHandler, ExecutionContext, Injectable, NestInterceptor, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { tap } from 'rxjs';

const KEY = 'public-cache';

/** Marks a controller whose answers are the same for everyone. Never use it on anything that knows the user. */
export const PublicCache = () => SetMetadata(KEY, true);

/** Private by default. Public caching is opt-in, and set only on success so a 404 is never cached. */
@Injectable()
export class PublicCacheInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const res = context.switchToHttp().getResponse<Response>();
    const shared = this.reflector.get<boolean>(KEY, context.getClass());
    if (!shared) res.setHeader('Cache-Control', 'no-store');
    return next.handle().pipe(tap(() => {
      if (shared) res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    }));
  }
}
