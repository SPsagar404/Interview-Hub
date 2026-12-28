import './env';
import { PrismaClient } from '@prisma/client';
import { setAdmin } from '../src/auth/admin-access';

async function main() {
  const [action, email] = process.argv.slice(2);
  if (!email || (action !== 'grant' && action !== 'revoke')) throw new Error('Usage: pnpm admin:grant you@example.com');
  const prisma = new PrismaClient();
  try {
    const done = await setAdmin(prisma, email, action === 'grant');
    console.log(`${done} ${action === 'grant' ? 'is now an admin' : 'is no longer an admin'} on ${new URL(process.env.DATABASE_URL!).host}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
