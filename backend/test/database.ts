import '../scripts/env';
import { PrismaClient } from '@prisma/client';
import { assertLocalDatabase } from '../src/db/local-only';

export const TEMPLATE = 'ihub_test_template';

export function databaseUrl(name: string): string {
  assertLocalDatabase(process.env.DATABASE_URL);
  const url = new URL(process.env.DATABASE_URL!);
  url.pathname = `/${name}`;
  return url.toString();
}

async function admin(...statements: string[]) {
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl('postgres') });
  try {
    for (const sql of statements) await prisma.$executeRawUnsafe(sql);
  } finally {
    await prisma.$disconnect();
  }
}

const drop = (name: string) => `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`;

export const createEmpty = (name: string) => admin(drop(name), `CREATE DATABASE "${name}"`);
export const dropDatabase = (name: string) => admin(drop(name));

/** A migrated database of its own for one test file. Only ever touches ihub_test_* names. */
export async function testDatabase(suffix: string) {
  const name = `ihub_test_${suffix}`;
  // Postgres refuses to copy a template while another session is using it, so retry.
  await admin(drop(name));
  for (let attempt = 1; ; attempt++) {
    try {
      await admin(`CREATE DATABASE "${name}" TEMPLATE "${TEMPLATE}"`);
      break;
    } catch (error) {
      if (attempt === 10) throw error;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl(name) });
  return {
    prisma,
    close: async () => {
      await prisma.$disconnect();
      await dropDatabase(name);
    },
  };
}
