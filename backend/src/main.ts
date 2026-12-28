import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configure } from './app.setup';
import { loadConfig } from './common/config';
import { NightlyService } from './questions/nightly.service';

async function main() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const config = loadConfig();
  const app = configure(await NestFactory.create<NestExpressApplication>(AppModule), config);
  await app.listen(config.port);
  app.get(NightlyService).start();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
