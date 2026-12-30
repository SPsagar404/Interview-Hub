import type { ReactNode } from 'react';
import { ROUND_ORDER, ROUNDS } from '@/lib/format';

export const SINCE_OPTIONS = [['3', 'Last 3 months'], ['6', 'Last 6 months'], ['12', 'Last 12 months']] as const;

const field = 'flex flex-col px-4 pt-2.5 pb-1.5 focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-accent-dark rounded-[7px]';
const control = 'h-9 w-full bg-transparent text-base text-ink outline-none';

function Select({ id, name, label, value, any, children }: { id: string; name: string; label: string; value?: string; any: string; children: ReactNode }) {
  return (
    <div className={`${field} relative md:border-l md:border-line`}>
      <label htmlFor={id} className="text-xs font-medium leading-tight text-muted-text">{label}</label>
      <select id={id} name={name} defaultValue={value ?? ''} className={`${control} appearance-none truncate pr-5`}>
        <option value="">{any}</option>
        {children}
      </select>
      <svg viewBox="0 0 12 12" className="pointer-events-none absolute right-4 bottom-[18px] size-3 text-muted-text" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m2 4 4 4 4-4" /></svg>
    </div>
  );
}

/** A plain GET form, so it works before JavaScript loads. */
export function SearchForm({ q, round, since }: { q?: string; round?: string; since?: string }) {
  return (
    <form action="/search" role="search" className="mt-6 grid grid-cols-2 rounded-card border border-control bg-surface md:grid-cols-[minmax(0,1fr)_200px_180px_auto]">
      <div className={`${field} col-span-2 border-b border-line md:col-span-1 md:border-b-0`}>
        <label htmlFor="q" className="text-xs font-medium leading-tight text-muted-text">Search</label>
        <input id="q" name="q" type="search" maxLength={100} defaultValue={q} placeholder="SDE, data science, Razorpay" className={`${control} placeholder:text-muted-text`} />
      </div>
      <Select id="round" name="round" label="Round" value={round} any="Any round">
        {ROUND_ORDER.map((r) => <option key={r} value={r}>{ROUNDS[r].label}</option>)}
      </Select>
      <Select id="since" name="since" label="Asked within" value={since} any="Any time">
        {SINCE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
      <button className="btn col-span-2 m-[7px] min-h-12 bg-accent-dark px-7 text-sm text-white hover:bg-accent-text md:col-span-1">Search</button>
    </form>
  );
}
