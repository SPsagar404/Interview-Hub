import Link from 'next/link';
import type { ReactNode } from 'react';
import type { RoundType } from '@/lib/types';

/** Initials, because company logos need permission. */
export function Monogram({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="tint grid size-9 flex-none place-items-center rounded-sm text-sm font-semibold text-accent-dark">
      {name[0]}
    </span>
  );
}

export function SectionHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="mb-1.5 flex min-h-11 items-center justify-between gap-4">
      <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
      {href && <Link href={href} className="inline-flex min-h-11 flex-none items-center font-medium text-accent-dark hover:underline">{link}</Link>}
    </div>
  );
}

export function PageHead({ crumbs = [], title, children, action, size = 'text-[27px] sm:text-[34px]' }: {
  crumbs?: { href: string; label: string }[]; title: string; children?: ReactNode; action?: ReactNode; size?: string;
}) {
  return (
    <div className="border-b border-line bg-surface">
      <div className="wrap pt-2.5 pb-7">
        {crumbs.length > 0 ? (
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-x-2 text-muted-text">
              {crumbs.map((c, i) => (
                <li key={c.href} className="flex items-center gap-2">
                  <Link href={c.href} className="inline-flex min-h-11 items-center hover:text-ink hover:underline">{c.label}</Link>
                  {i < crumbs.length - 1 && <span aria-hidden="true">/</span>}
                </li>
              ))}
            </ol>
          </nav>
        ) : <div className="h-6" />}
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
          <h1 className={`${size} max-w-[34ch] text-balance font-semibold leading-[1.2] tracking-[-0.022em]`}>{title}</h1>
          {action}
        </div>
        {children}
      </div>
    </div>
  );
}

/** For lists that fill up as people report questions. */
export function NothingYet({ what }: { what: string }) {
  return (
    <div className="panel p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold tracking-tight">Nothing reported yet</h2>
      <p className="mt-1 max-w-[62ch] text-sm text-subtle">{what} Until then, you can study in Practice.</p>
      <p className="mt-4 flex flex-wrap gap-3">
        <Link href="/contribute" className="btn bg-accent-dark text-white hover:bg-accent-text">Report an interview</Link>
        <Link href="/practice" className="btn border border-control hover:border-ink">Go to Practice</Link>
      </p>
    </div>
  );
}

export function Facts({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="mt-6 grid grid-cols-2 border-t border-line sm:grid-cols-4">
      {items.map((f, i) => (
        <div key={f.label} className={`flex flex-col-reverse justify-end border-line py-3.5 sm:border-t-0 sm:pl-5 sm:first:pl-0 ${i > 1 ? 'border-t' : ''} ${i % 2 ? 'border-l pl-4' : ''} ${i === 2 ? 'sm:border-l' : ''}`}>
          <dt className="mt-0.5 text-xs text-muted-text">{f.label}</dt>
          <dd className="num text-[22px] font-medium leading-tight">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const PATHS: Record<RoundType, ReactNode> = {
  TAKE_HOME: <path d="M3 9.5 11 3l8 6.5V19H3zM8.500 19v-6h5v6" />,
  PAIR_PROGRAMMING: <><rect x="2.5" y="4" width="7.5" height="14" rx="1" /><rect x="12" y="4" width="7.5" height="14" rx="1" /><path d="M5 8h2.500M5 11h2.500M14.500 8H17M14.500 11H17" /></>,
  AI_AUGMENTED: <><rect x="2.5" y="4" width="17" height="14" rx="1" /><path d="m6 9 2.500 2L6 13M11 14h5" /></>,
  SYSTEM_DESIGN: <><rect x="8" y="3" width="6" height="5" /><rect x="2.5" y="14" width="6" height="5" /><rect x="13.5" y="14" width="6" height="5" /><path d="M11 8v3M5.500 14v-3h11v3" /></>,
  ALGORITHM_SCREEN: <path d="M4 18v-6M9 18V8M14 18V4M19 18v-8" />,
  BEHAVIOURAL: <path d="M3 4h16v11H10l-4 4v-4H3z" />,
  DOMAIN: <><circle cx="11" cy="11" r="8" /><circle cx="11" cy="11" r="3" /></>,
  UNKNOWN: <circle cx="11" cy="11" r="8" />,
};
export const RoundIcon = ({ round }: { round: RoundType }) => (
  <svg viewBox="0 0 22 22" className="row-span-2 size-6 text-accent-dark" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">{PATHS[round]}</svg>
);
