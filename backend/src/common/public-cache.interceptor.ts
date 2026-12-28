import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Response } from 'express';
import { tap } from 'rxjs';

/** Set only on success, so an error or a 404 is never cached. */
@Injectable()
export class PublicCacheInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const res = context.switchToHttp().getResponse<Response>();
    return next.handle().pipe(tap(() => {
      if (!res.getHeader('Cache-Control')) res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    }));
  }
}
