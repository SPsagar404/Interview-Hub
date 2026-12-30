import Link from 'next/link';
import type { StudyItem } from '@/lib/types';
import { Answer } from './answer';
import { BadgeRow } from './badge-row';
import { SaveButton } from './save-button';

const Names = ({ links, base }: { links: StudyItem['companies']; base: string }) => links.map((l, i) => (
  <span key={l.slug}>{i > 0 && ', '}{l.hasPage ? <Link href={`${base}/${l.slug}`} className="font-medium text-accent-dark hover:underline">{l.name}</Link> : l.name}</span>
));

/** Every question of a topic on one page: a numbered index, then each question with its full answer. */
export function StudyList({ items }: { items: StudyItem[] }) {
  return (
    <>
      <nav aria-label="Questions on this page" className="panel p-4 sm:p-5">
        <h2 className="text-[17px] font-semibold tracking-tight">Questions on this page</h2>
        <ol className="mt-1">
          {items.map((i, n) => (
            <li key={i.question.id}>
              <a href={`#q${n + 1}`} className="flex min-h-11 items-center gap-3 py-1.5 hover:text-accent-dark">
                <span aria-hidden="true" className="num w-6 flex-none text-right text-muted-text">{n + 1}</span><span className="min-w-0">{i.question.body}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-6 grid gap-5">
        {items.map((i, n) => (
          <article key={i.question.id} id={`q${n + 1}`} className="panel min-w-0 scroll-mt-4 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <h2 className="max-w-[62ch] text-[17px] font-semibold leading-[1.5] tracking-tight">
                <span className="num mr-2 text-muted-text">{n + 1}.</span><Link href={`/question/${i.question.id}`} className="hover:text-accent-dark">{i.question.body}</Link>
              </h2>
              <SaveButton id={i.question.id} className="-mt-2 -mr-3" />
            </div>
            <BadgeRow question={i.question} className="mt-2.5" />
            <p className="mt-2.5 mb-5 text-subtle">Asked at <Names links={i.companies} base="/company" />{i.roles.length > 0 && <> for <Names links={i.roles} base="/role" /></>}</p>
            {i.answer ? <Answer source={i.answer} reviewed={i.answerReviewed} /> : <p className="text-subtle">No answer for this question yet.</p>}
          </article>
        ))}
      </div>
    </>
  );
}
