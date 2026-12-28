import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { createEmpty, databaseUrl, dropDatabase, TEMPLATE } from './database';

const root = resolve(__dirname, '..');

function prismaCli(url: string, ...args: string[]) {
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), ...args], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}

export default async function setup() {
  await createEmpty(TEMPLATE);
  const url = databaseUrl(TEMPLATE);
  prismaCli(url, 'migrate', 'deploy');
  // Fails the run when schema.prisma has changes that no migration covers.
  prismaCli(url, 'migrate', 'diff', '--from-url', url, '--to-schema-datamodel', 'prisma/schema.prisma', '--exit-code');
  return () => dropDatabase(TEMPLATE);
}
