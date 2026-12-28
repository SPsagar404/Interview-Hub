import Link from 'next/link';
import { ROUNDS } from '@/lib/format';
import type { RoundType, Stats } from '@/lib/types';
import { RoundIcon } from './ui';

export function RoundGrid({ rounds, counts }: { rounds: RoundType[]; counts: Stats['rounds'] }) {
  const count = new Map(counts.map((c) => [c.roundType, c.count]));
  return (
    <ul className="grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
      {rounds.map((r) => (
        <li key={r} className="grid bg-surface">
          <Link href={`/search?round=${r}`} className="grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-3.5 gap-y-0.5 p-4 hover:bg-bg focus-visible:-outline-offset-2 sm:p-[18px]">
            <RoundIcon round={r} />
            <span className="text-sm font-semibold">{ROUNDS[r].label}</span>
            <span className="num text-lg font-medium leading-tight">{count.get(r) ?? 0}<span className="sr-only"> questions</span></span>
            <span className="col-span-2 col-start-2 text-xs text-muted-text">{ROUNDS[r].about}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
