import { execFileSync, spawn } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { seed } from '../seed/seed';
import { createEmpty, databaseUrl } from './database';

/** The built API on a fresh, seeded database, for the frontend's browser tests. */
async function main() {
  await createEmpty('ihub_test_e2e');
  const url = databaseUrl('ihub_test_e2e');
  const env = { ...process.env, DATABASE_URL: url };
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], { env, stdio: 'pipe' });
  const prisma = new PrismaClient({ datasourceUrl: url });
  await seed(prisma);
  await prisma.$disconnect();
  const api = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => api.kill());
  api.on('exit', (code) => process.exit(code ?? 0));
}

void main();
