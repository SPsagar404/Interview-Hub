import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configure, openApiDocument } from './app.setup';
import { loadConfig } from './common/config';

async function main() {
  const app = configure(await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error'] }), loadConfig());
  writeFileSync('openapi.json', JSON.stringify(openApiDocument(app), null, 2) + '\n');
  await app.close();
}

void main();
