import { RoundGrid } from '@/components/round-grid';
import { PageHead } from '@/components/ui';
import { getStats } from '@/lib/api';
import { ROUND_ORDER } from '@/lib/format';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
export const metadata = pageMeta('/rounds', 'Interview rounds', 'Reported interview questions by round: take-home, pair programming, AI-augmented, system design and more.');

export default async function Rounds() {
  const { rounds } = await getStats();
  return (
    <>
      <PageHead title="Interview rounds"><p className="mt-2 max-w-[62ch] text-[15px] text-subtle">Pick the round you have coming up to see what was asked in it.</p></PageHead>
      <div className="wrap pt-7"><RoundGrid rounds={ROUND_ORDER} counts={rounds} /></div>
    </>
  );
}
