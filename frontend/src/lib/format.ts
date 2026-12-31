import type { Question, RoundType } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12" to "Dec 2026". An unknown month says so: the field is never dropped. */
export function formatMonth(month: string | null): string {
  if (!month) return 'Month unknown';
  const [year, m] = month.split('-');
  return `${MONTHS[Number(m) - 1]} ${year}`;
}

/** "YYYY-MM", `months` before `now`. */
export function monthsBefore(now: Date, months: number): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1)).toISOString().slice(0, 7);
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const ROUNDS: Record<RoundType, { label: string; about: string }> = {
  TAKE_HOME: { label: 'Take-home', about: 'Build something in your own time' },
  PAIR_PROGRAMMING: { label: 'Pair programming', about: 'Live coding with an engineer' },
  AI_AUGMENTED: { label: 'AI-augmented', about: 'Working with an AI assistant' },
  SYSTEM_DESIGN: { label: 'System design', about: 'Architecture and trade-offs' },
  ALGORITHM_SCREEN: { label: 'Algorithm screen', about: 'Timed data structure problems' },
  BEHAVIOURAL: { label: 'Behavioural', about: 'Past work and judgement' },
  DOMAIN: { label: 'Domain', about: 'Deep questions on one technology' },
  UNKNOWN: { label: 'Round unknown', about: 'The report did not say' },
};
export const ROUND_ORDER = (Object.keys(ROUNDS) as RoundType[]).filter((r) => r !== 'UNKNOWN');

export const TIERS: Record<Question['verificationTier'], string> = {
  VERIFIED: 'Verified', REPORTED: 'Reported', UNCONFIRMED: 'Unconfirmed',
};
export const AI_POLICIES: Record<Question['aiPolicy'], string> = {
  ALLOWED: 'AI allowed', PROHIBITED: 'AI prohibited', EXPECTED: 'AI expected', UNKNOWN: 'AI policy unknown',
};

export const roleNames = (roles: { name: string }[]) => roles.map((r) => r.name).join(', ') || 'Role unknown';
