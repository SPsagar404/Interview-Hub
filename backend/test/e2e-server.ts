import { execFileSync, spawn } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { hash } from 'argon2';
import { seed } from '../seed/seed';
import { createEmpty, databaseUrl } from './database';

/** The built API on a fresh, seeded database, for the frontend's browser tests. */
async function main() {
  await createEmpty('ihub_test_e2e');
  const url = databaseUrl('ihub_test_e2e');
  // One trusted proxy, so each test browser can present its own address and the sign-in limit stays on.
  const env = { ...process.env, DATABASE_URL: url, TRUST_PROXY: '1' };
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], { env, stdio: 'pipe' });
  const prisma = new PrismaClient({ datasourceUrl: url });
  await seed(prisma);
  // Ready-made accounts, one per browser size. They exist in this throwaway database only.
  const passwordHash = await hash('correct horse battery');
  for (const size of ['desktop', 'phone'])
    for (const [name, isAdmin] of [['admin', true], ['sender', false]] as const)
      await prisma.user.create({ data: { email: `${name}_${size}@example.com`, handle: `${name}_${size}`, passwordHash, emailVerifiedAt: new Date(), isAdmin } });
  await prisma.$disconnect();
  const api = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => api.kill());
  api.on('exit', (code) => process.exit(code ?? 0));
}

void main();
