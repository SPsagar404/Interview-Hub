import { z } from 'zod';
import { monthsBefore, ROUND_ORDER } from './format';

/** Bad values are dropped, not shown as errors: people edit and share these links. */
const schema = z.object({
  q: z.string().trim().max(100).catch('').default(''),
  round: z.enum(ROUND_ORDER as [string, ...string[]]).optional().catch(undefined),
  since: z.enum(['3', '6', '12']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(500).catch(1).default(1),
});
export type Search = z.infer<typeof schema>;

export const parseSearch = (params: URLSearchParams): Search => schema.parse(Object.fromEntries(params));

export function apiQuery({ q, round, since, page }: Search, now = new Date()): string {
  const out = new URLSearchParams({ page: String(page) });
  if (q) out.set('q', q);
  if (round) out.set('round', round);
  // "Last 3 months" is this month and the two before it.
  if (since) out.set('since', monthsBefore(now, Number(since) - 1));
  return out.toString();
}

export function pageHref({ q, round, since }: Search, page: number): string {
  const out = new URLSearchParams();
  if (q) out.set('q', q);
  if (round) out.set('round', round);
  if (since) out.set('since', since);
  if (page > 1) out.set('page', String(page));
  return `/search?${out}`;
}
