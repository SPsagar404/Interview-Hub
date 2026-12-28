import type { Company, Prisma } from '@prisma/client';

const exactly = (s: string) => ({ equals: s.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const });

/** Finds the company someone typed, by name or alias. Never guesses: a near match is no match. */
export async function findCompany(db: Prisma.TransactionClient, typed: string): Promise<Company | null> {
  const name = typed.trim();
  return (await db.company.findFirst({ where: { name: exactly(name) } }))
    ?? db.company.findFirst({ where: { aliases: { hasSome: [name, name.toUpperCase(), name.toLowerCase()] } } });
}

export const toSlug = (name: string) =>
  name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
