import './env';
import { PrismaClient } from '@prisma/client';
import { clearSample } from '../src/db/clear-sample';
import { assertLocalDatabase } from '../src/db/local-only';

async function main() {
  assertLocalDatabase(process.env.DATABASE_URL);
  const prisma = new PrismaClient();
  try {
    const { questions, answers, kept } = await clearSample(prisma);
    console.log(`Deleted ${questions} sample questions and ${answers} answers. Kept ${kept} that have something real attached.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
