import Link from 'next/link';
import type { StudyItem, Topic } from '@/lib/types';
import { BadgeRow } from './badge-row';

const CODING = ['ALGORITHM_SCREEN', 'PAIR_PROGRAMMING', 'TAKE_HOME', 'AI_AUGMENTED'];

function Group({ title, items, slug }: { title: string; items: { item: StudyItem; n: number }[]; slug: string }) {
  if (!items.length) return null;
  return (
    <div className="px-4 pt-3.5 pb-2 sm:px-5">
      <h4 className="text-xs font-semibold text-muted-text">{title}</h4>
      <ul className="divide-y divide-line">
        {items.map(({ item: i, n }) => (
          <li key={i.question.id} className="pt-1 pb-3">
            <Link href={`/topic/${slug}#q${n}`} className="mb-1 flex min-h-11 items-center py-1.5 text-sm font-medium leading-[1.55] text-accent-dark hover:underline">{i.question.body}</Link>
            <BadgeRow question={i.question} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The site's index: each topic with links straight to its questions. `limit` keeps the home page short. */
export function StudyIndex({ topics, limit = Infinity }: { topics: Topic[]; limit?: number }) {
  return (
    <div className="gap-4 md:columns-2 lg:columns-3">
      {topics.map((t) => {
        // Numbers match the ones on the topic page.
        const items = t.study.map((item, i) => ({ item, n: i + 1 })).slice(0, limit);
        const coding = (x: (typeof items)[number]) => CODING.includes(x.item.question.roundType);
        return (
          <section key={t.slug} className="panel mb-4 break-inside-avoid overflow-hidden">
            <h3 className="tint text-accent-dark"><Link href={`/topic/${t.slug}`} className="flex min-h-12 items-center px-4 text-base font-semibold hover:underline sm:px-5">{t.name} interview questions</Link></h3>
            <Group title="Concepts" items={items.filter((x) => !coding(x))} slug={t.slug} />
            <Group title="Coding questions" items={items.filter(coding)} slug={t.slug} />
            <Link href={`/topic/${t.slug}`} className="flex min-h-11 items-center border-t border-line px-4 font-medium text-accent-dark hover:underline sm:px-5">Read all {t.study.length} with answers</Link>
          </section>
        );
      })}
    </div>
  );
}
