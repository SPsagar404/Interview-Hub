import '../scripts/env';
import { PrismaClient } from '@prisma/client';
import { assertLocalDatabase } from '../src/db/local-only';
import { seed } from './seed';

async function main() {
  assertLocalDatabase(process.env.DATABASE_URL);
  const prisma = new PrismaClient();
  try {
    if (await prisma.company.count()) {
      console.log('Database already has data, nothing seeded. Use `pnpm db:reset` to start again.');
      return;
    }
    await seed(prisma);
    console.log(`Seeded ${await prisma.question.count()} sample questions.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
