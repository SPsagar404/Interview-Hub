'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { StudyItem } from '@/lib/types';
import { BadgeRow } from './badge-row';
import { SaveButton } from './save-button';

const Names = ({ links, base }: { links: StudyItem['companies']; base: string }) => links.map((l, i) => (
  <span key={l.slug}>{i > 0 && ', '}{l.hasPage ? <Link href={`${base}/${l.slug}`} className="font-medium text-accent-dark hover:underline">{l.name}</Link> : l.name}</span>
));

/** Links to the questions of StudyList on the same page, where each one has its badges. */
export function Contents({ items }: { items: StudyItem[] }) {
  return (
    <ol>
      {items.map((s, n) => (
        <li key={s.question.id}>
          <a href={`#q${n + 1}`} className="flex min-h-11 gap-2.5 py-2 leading-[1.5] hover:text-accent-dark lg:min-h-0"><span aria-hidden="true" className="num w-5 flex-none text-right text-muted-text">{n + 1}</span>{s.question.body}</a>
        </li>
      ))}
    </ol>
  );
}

/**
 * Questions to read straight through, with every answer open. Each can be closed. Every answer is in the server-rendered HTML, open or not, and works without scripts.
 * `answers` are rendered on the server, in the order of `items`.
 */
export function StudyList({ items, answers }: { items: StudyItem[]; answers: ReactNode[] }) {
  const list = useRef<HTMLOListElement>(null);
  const [find, setFind] = useState('');
  const [openCount, setOpenCount] = useState(items.length);
  const all = () => [...(list.current?.querySelectorAll('details') ?? [])];
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = items.map((i) => {
    const text = [i.question.body, ...i.companies.map((c) => c.name), ...i.roles.map((r) => r.name)].join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const shown = matches.filter(Boolean).length;

  // A link such as #q3 opens that question.
  useEffect(() => {
    const show = () => {
      const target = /^#q\d+$/.test(location.hash) ? document.querySelector<HTMLDetailsElement>(location.hash) : null;
      if (!target) return;
      target.open = true;
      target.scrollIntoView();
    };
    show();
    addEventListener('hashchange', show);
    return () => removeEventListener('hashchange', show);
  }, []);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <input
          type="search" aria-label="Find a question on this page" placeholder="Question or company" value={find} onChange={(e) => setFind(e.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-sm border border-control bg-surface px-3 text-sm placeholder:text-muted-text max-sm:text-base sm:max-w-[340px]"
        />
        <button type="button" className="min-h-11 px-2 font-medium text-accent-dark hover:underline sm:ml-auto" onClick={() => { const open = openCount < items.length; all().forEach((d) => { d.open = open; }); }}>
          {openCount < items.length ? 'Open all' : 'Close all'}
        </button>
      </div>
      <p role="status" className={find ? 'mb-3 text-subtle' : 'sr-only'}>{shown === 0 ? 'No question here matches. Try fewer words.' : `${shown} of ${items.length} questions`}</p>
      <ol ref={list} className="grid grid-cols-[minmax(0,1fr)] gap-3">
        {items.map((i, n) => (
          <li key={i.question.id} hidden={!matches[n]}>
            <details id={`q${n + 1}`} open onToggle={() => setOpenCount(all().filter((d) => d.open).length)} className="group panel min-w-0 scroll-mt-3 open:border-control">
              <summary className="flex cursor-pointer list-none items-start gap-3 rounded-card p-4 hover:bg-bg sm:gap-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="tint num grid size-8 flex-none place-items-center rounded-sm text-sm font-medium text-accent-dark">{n + 1}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="max-w-[62ch] text-[17px] font-semibold leading-[1.5] tracking-tight text-pretty sm:text-lg">{i.question.body}</h2>
                  <p className="mt-0.5 mb-2.5 text-subtle">Asked at {i.companies.map((c) => c.name).join(', ')}</p>
                  <BadgeRow question={i.question} />
                </div>
                <svg viewBox="0 0 20 20" className="mt-1.5 size-5 flex-none text-subtle group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m5 7.500 5 5 5-5" /></svg>
              </summary>
              <div className="border-t border-line p-4 sm:py-6 sm:pr-6 sm:pl-[68px]">
                {i.answer ? answers[n] : <p className="text-subtle">No answer for this question yet.</p>}
                <p className="mt-5 text-subtle">Asked at <Names links={i.companies} base="/company" />{i.roles.length > 0 && <> for <Names links={i.roles} base="/role" /></>}.</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 border-t border-line pt-2">
                  <SaveButton id={i.question.id} className="-ml-3" />
                  <Link href={`/question/${i.question.id}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">Question page</Link>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
}
