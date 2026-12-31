import Link from 'next/link';
import { countLabel, type Practice } from '@/lib/practice';

/** One box for each page of study material, with links straight to what is in it. */
export function PracticeIndex({ pages, limit = Infinity }: { pages: Practice[]; limit?: number }) {
  return (
    <div className="gap-4 md:columns-2 lg:columns-3">
      {pages.map((p) => (
        <section key={p.slug} className="panel mb-4 break-inside-avoid overflow-hidden">
          <h3 className="tint text-accent-dark"><Link href={`/practice/${p.slug}`} className="flex min-h-12 items-center px-4 py-2 text-base font-semibold leading-snug hover:underline sm:px-5">{p.title}</Link></h3>
          <p className="px-4 pt-3 text-subtle sm:px-5">{p.about}</p>
          {p.kind !== 'Quizzes' && (
            <ul className="px-4 pt-1 sm:px-5">
              {p.items.slice(0, limit).map((i, n) => (
                <li key={i.title}><Link href={`/practice/${p.slug}#p${n + 1}`} className="flex min-h-11 items-center py-1.5 text-sm font-medium leading-[1.5] text-accent-dark hover:underline">{i.title}</Link></li>
              ))}
            </ul>
          )}
          <Link href={`/practice/${p.slug}`} className="mt-2 flex min-h-11 items-center border-t border-line px-4 font-medium text-accent-dark hover:underline sm:px-5">{p.kind === 'Quizzes' ? 'Start the quiz' : 'Read all'}: {countLabel(p)}</Link>
        </section>
      ))}
    </div>
  );
}
