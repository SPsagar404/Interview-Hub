import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';

export const DOCS_PATH = '/api/docs';
export const DOCS_COOKIE = 'ih_docs';

/** Swagger's own routes skip Nest guards, so this check runs in front of all of them. Anyone else gets a 404. */
export function serveDocs(app: NestExpressApplication, document: () => OpenAPIObject): void {
  app.use(DOCS_PATH, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = new RegExp(`(?:^|;\\s*)${DOCS_COOKIE}=([^;]+)`).exec(req.header('cookie') ?? '')?.[1] ?? '';
      const { sub } = await app.get(JwtService, { strict: false }).verifyAsync<{ sub: string }>(token, { audience: 'docs' });
      const user = await app.get(PrismaService, { strict: false }).user.findUnique({ where: { id: sub }, select: { isAdmin: true } });
      if (!user?.isAdmin) throw new Error('not an admin');
    } catch {
      res.status(404).json({ statusCode: 404, message: 'Not Found' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  // raw: false turns off /api/docs-json and /api/docs-yaml, which sit outside the path checked above.
  SwaggerModule.setup(DOCS_PATH.slice(1), app, document, { raw: false });
}
