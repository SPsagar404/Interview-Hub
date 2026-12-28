import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Config } from './common/config';

/** Shared by the server, the tests and the OpenAPI export, so all three behave the same. */
export function configure(app: NestExpressApplication, config: Config): NestExpressApplication {
  app.setGlobalPrefix('api');
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.enableCors({ origin: config.webOrigins });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
  return app;
}

/** Served at /api/docs once admin accounts exist (step 5). Until then it is only written to openapi.json. */
export const openApiDocument = (app: NestExpressApplication) =>
  SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('Interview Hub API').setVersion('1').build());
