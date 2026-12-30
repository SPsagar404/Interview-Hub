import { createHash } from 'node:crypto';
import type { AiPolicy, Prisma, PrismaClient, RoundType, VerificationTier } from '@prisma/client';
import { fingerprint } from '../src/db/fingerprint';
import { ARCHIVE_FLOOR, freshnessScore, monthStart } from '../src/db/freshness';
import { SAMPLE_SOURCE_URL } from '../src/db/sample';
import { APPROACH_NOTES, CATEGORIES, COMPANIES, ROLES, SHARED_ROLES } from './bank';

export { SAMPLE_SOURCE_URL };

const DAY = 86_400_000;
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const seedId = (kind: string, key: string) =>
  'c' + createHash('sha256').update(`${kind}:${key}`).digest('hex').slice(0, 24);

/** mulberry32: repeatable, so every developer gets the same data. */
function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AI_POLICIES: Record<RoundType, readonly AiPolicy[]> = {
  ALGORITHM_SCREEN: ['PROHIBITED', 'PROHIBITED', 'UNKNOWN'],
  SYSTEM_DESIGN: ['PROHIBITED', 'UNKNOWN', 'UNKNOWN'],
  TAKE_HOME: ['ALLOWED', 'ALLOWED', 'PROHIBITED'],
  PAIR_PROGRAMMING: ['ALLOWED', 'PROHIBITED', 'UNKNOWN'],
  AI_AUGMENTED: ['EXPECTED'],
  BEHAVIOURAL: ['UNKNOWN'],
  DOMAIN: ['PROHIBITED', 'UNKNOWN'],
  UNKNOWN: ['UNKNOWN'],
};

/** Gives each company two focus roles, then fills the rest from whichever role has least coverage. */
function assign(): { company: number; role: number; question: number }[] {
  const uses = ROLES.map((r) => r.questions.map(() => 0));
  const roleTotal = (r: number) => uses[r]!.reduce((a, b) => a + b, 0);
  const out: { company: number; role: number; question: number }[] = [];

  COMPANIES.forEach(([, , count], company) => {
    const taken = new Set<string>();
    const take = (role: number): boolean => {
      const free = uses[role]!.map((n, q) => ({ n, q })).filter(({ q }) => !taken.has(`${role}/${q}`));
      const pick = free.sort((a, b) => a.n - b.n || a.q - b.q)[0];
      if (!pick) return false;
      taken.add(`${role}/${pick.q}`);
      uses[role]![pick.q]!++;
      out.push({ company, role, question: pick.q });
      return true;
    };
    const first = company % ROLES.length;
    const second = (company + 2) % ROLES.length;
    for (let i = 0; i < Math.ceil(count * 0.4); i++) take(first);
    for (let i = 0; i < Math.floor(count * 0.25); i++) take(second);
    while (taken.size < count) {
      const order = ROLES.map((_, r) => r).sort((a, b) => roleTotal(a) - roleTotal(b) || a - b);
      if (!order.some(take)) throw new Error('Question bank is too small for this company');
    }
  });
  return out;
}

export async function seed(prisma: PrismaClient, now = new Date()): Promise<void> {
  const rand = random(20261);
  const companies = COMPANIES.map(([name, sector, , aliases]) => {
    const slug = slugify(name);
    return { id: seedId('company', slug), slug, name, sector, aliases: aliases ?? [], coverageScore: 0, lastReportedAt: null as Date | null };
  });
  const roles = [...ROLES, ...SHARED_ROLES].map(({ slug, family, title, variants }) => ({ id: seedId('role', slug), slug, family, title, titleVariants: variants }));
  const categories = Object.entries(CATEGORIES).map(([slug, name]) => ({ id: seedId('category', slug), slug, name }));

  const questions: Prisma.QuestionCreateManyInput[] = [];
  const questionRoles: Prisma.QuestionRoleCreateManyInput[] = [];
  const sources: Prisma.QuestionSourceCreateManyInput[] = [];
  const notes: Prisma.ApproachNoteCreateManyInput[] = [];

  assign().forEach(({ company: c, role: r, question: q }, i) => {
    const company = companies[c]!;
    const role = ROLES[r]!;
    const [roundType, category, body] = role.questions[q]!;
    const print = fingerprint(company.id, body);
    const id = seedId('question', print);

    // 0 to 17 months back, leaning recent.
    const askedMonth = monthStart(now, Math.floor(rand() ** 1.4 * 18));
    const score = freshnessScore(roundType, askedMonth, now);
    const verificationTier: VerificationTier = i % 4 === 0 ? 'VERIFIED' : i % 8 === 3 ? 'UNCONFIRMED' : 'REPORTED';
    const timesReported = verificationTier === 'UNCONFIRMED' ? 1 : 1 + Math.floor(rand() ** 2 * 5);
    const policies = AI_POLICIES[roundType];

    questions.push({
      id, body, fingerprint: print, roundType, verificationTier, askedMonth, timesReported,
      companyId: company.id,
      categoryId: seedId('category', category),
      aiPolicy: policies[Math.floor(rand() * policies.length)]!,
      status: score < ARCHIVE_FLOOR ? 'ARCHIVED' : 'LIVE',
      askedMonthPrecision: verificationTier === 'VERIFIED' ? 'exact' : 'approx',
      freshnessScore: score,
      difficulty: ['easy', 'medium', 'medium', 'hard'][Math.floor(rand() * 4)]!,
      tags: [category],
    });

    const shared = SHARED_ROLES.filter((s) => s.questions.includes(`${role.slug}/${q}`));
    for (const { slug } of [role, ...shared]) questionRoles.push({ questionId: id, roleId: seedId('role', slug) });

    for (let s = 0; s < timesReported; s++) {
      // Reports arrive within six weeks of the asked month, and never in the future.
      const latest = Math.min(now.getTime(), askedMonth.getTime() + 45 * DAY);
      const reportedAt = new Date(askedMonth.getTime() + rand() * (latest - askedMonth.getTime()));
      const contributed = verificationTier === 'VERIFIED' || rand() < 0.5;
      sources.push({ questionId: id, sourceKind: contributed ? 'CONTRIBUTED' : 'SCRAPED', sourceUrl: SAMPLE_SOURCE_URL, reportedAt });
      if (!company.lastReportedAt || reportedAt > company.lastReportedAt) company.lastReportedAt = reportedAt;
    }
    company.coverageScore++;

    const note = APPROACH_NOTES[`${role.slug}/${q}`];
    if (note) notes.push({ questionId: id, body: note });
  });

  await prisma.$transaction([
    prisma.company.createMany({ data: companies }),
    prisma.role.createMany({ data: roles }),
    prisma.category.createMany({ data: categories }),
    prisma.question.createMany({ data: questions }),
    prisma.questionRole.createMany({ data: questionRoles }),
    prisma.questionSource.createMany({ data: sources }),
    prisma.approachNote.createMany({ data: notes }),
  ]);
}
