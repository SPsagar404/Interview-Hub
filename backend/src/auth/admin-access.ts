import type { PrismaClient } from '@prisma/client';

/** The only code that writes isAdmin. It runs from the command line, never from a request. */
export async function setAdmin(prisma: PrismaClient, typed: string, isAdmin: boolean): Promise<string> {
  const email = typed.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No account uses ${email}. Sign in on the website once, then run this again.`);
  // Anyone can register an address they do not own. Confirming it proves they do.
  if (isAdmin && !user.emailVerifiedAt) throw new Error(`${email} is not confirmed. Sign in with Google or open the link in the confirmation email first.`);
  await prisma.user.update({ where: { id: user.id }, data: { isAdmin } });
  return email;
}
