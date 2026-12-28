import type { RoundType } from '@prisma/client';

/** Months for a report to lose half its weight. Take-home and AI-augmented rounds change fastest. */
export const HALF_LIFE_MONTHS: Record<RoundType, number> = {
  ALGORITHM_SCREEN: 18,
  BEHAVIOURAL: 18,
  SYSTEM_DESIGN: 14,
  DOMAIN: 12,
  PAIR_PROGRAMMING: 9,
  UNKNOWN: 9,
  TAKE_HOME: 6,
  AI_AUGMENTED: 4,
};

/** Below this a question is archived: still reachable and indexed, but out of default results. */
export const ARCHIVE_FLOOR = 0.2;

/** First day of the month, UTC, `monthsAgo` months before `now`. */
export function monthStart(now: Date, monthsAgo = 0): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
}

export function freshnessScore(roundType: RoundType, askedMonth: Date, now: Date): number {
  const months =
    (now.getUTCFullYear() - askedMonth.getUTCFullYear()) * 12 + now.getUTCMonth() - askedMonth.getUTCMonth();
  return 0.5 ** (Math.max(0, months) / HALF_LIFE_MONTHS[roundType]);
}
