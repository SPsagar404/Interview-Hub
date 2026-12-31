'use client';

import type { ReactNode } from 'react';
import { ApiError } from '@/lib/client-api';
import type { QuestionStatus } from '@/lib/types';

export const quiet = 'btn border border-control bg-surface hover:border-ink disabled:opacity-60';
export const solid = 'btn bg-accent-dark text-white hover:bg-accent-text disabled:opacity-60';
export const tick = 'size-5 flex-none accent-accent-dark';
export const problem = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
export const saved = (text: string, siteUpdated = true) => (siteUpdated ? text : `${text} Pages may take up to an hour to show it.`);

export const STATUSES: Record<QuestionStatus, string> = { LIVE: 'Live', ARCHIVED: 'Archived', HELD: 'Hidden', REMOVED: 'Merged or removed' };

export interface Note { text: string; bad?: boolean }
/** Always on the page, so screen readers hear it when the text changes. */
export const Status = ({ note }: { note: Note | null }) => <p role="status" className={note ? `my-3 ${note.bad ? 'text-danger-text' : 'text-good-text'}` : 'sr-only'}>{note?.text}</p>;

export function AdminHead({ title, lead, action }: { title: string; lead?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {lead && <p className="text-subtle">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-3">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={quiet}>Previous</button>
      <span className="num">{page} of {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={quiet}>Next</button>
    </nav>
  );
}

export function SearchBox({ label, onSearch, children }: { label: string; onSearch: (data: FormData) => void; children?: ReactNode }) {
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); onSearch(new FormData(e.currentTarget)); }} className="mb-4 flex flex-wrap gap-2">
      <input name="q" type="search" aria-label={label} placeholder={label} maxLength={100} className="h-11 min-w-0 flex-1 basis-56 rounded-sm border border-control bg-surface px-3 text-base" />
      {children}
      <button className={solid}>Search</button>
    </form>
  );
}
