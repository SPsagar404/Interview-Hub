'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Field, FormError, SelectField, useForm } from '@/components/form';
import { LoadError } from '@/components/load-error';
import { api, ApiError } from '@/lib/client-api';
import { ROUND_ORDER, ROUNDS } from '@/lib/format';
import { daysUntil, trackForm } from '@/lib/forms';
import type { Track } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const OUTCOMES = { waiting: 'Waiting to hear', next_round: 'Next round', offer: 'Offer', rejected: 'Not this time', withdrew: 'I withdrew' };
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const byDate = (a: Track, b: Track) => a.scheduledAt.localeCompare(b.scheduledAt);

function AddInterview({ company, onAdded }: { company: string; onAdded: (t: Track) => void }) {
  const { errors, busy, onSubmit } = useForm(trackForm, async (values, form) => {
    onAdded(await api<Track>('/tracks', 'POST', values));
    form.reset();
  });
  return (
    <form onSubmit={onSubmit} noValidate className="panel grid gap-4 p-4 sm:p-5">
      <h2 className="text-[17px] font-semibold tracking-tight">Add an interview</h2>
      <FormError>{errors.form}</FormError>
      <Field label="Company" name="companyName" defaultValue={company} maxLength={100} error={errors.companyName} />
      <Field label="Role" name="roleTitle" maxLength={100} error={errors.roleTitle} />
      <SelectField label="Round" name="roundType" defaultValue="UNKNOWN">
        <option value="UNKNOWN">Not sure yet</option>
        {ROUND_ORDER.map((r) => <option key={r} value={r}>{ROUNDS[r].label}</option>)}
      </SelectField>
      <Field label="Date and time" name="scheduledAt" type="datetime-local" error={errors.scheduledAt} />
      <button disabled={busy} className="btn bg-accent-dark text-sm text-white hover:bg-accent-text disabled:opacity-60">Add interview</button>
    </form>
  );
}

function Item({ track: t, past, onChange }: { track: Track; past: boolean; onChange: (t: Track) => void }) {
  const [error, setError] = useState<string | null>(null);
  const update = async (change: { state?: string; outcome?: string | null }) => {
    setError(null);
    try {
      onChange(await api<Track>(`/tracks/${encodeURIComponent(t.id)}`, 'PATCH', change));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'That did not save. Try again.');
    }
  };
  const known = t.roundType !== 'UNKNOWN';
  const prep = `/search?q=${encodeURIComponent(t.companyName)}${known ? `&round=${t.roundType}` : ''}`;
  const quiet = 'btn border border-control bg-surface px-3 hover:border-ink';
  return (
    <li className="p-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-[15px] font-semibold">{t.companyName}</h3>
        <span className="num text-xs font-medium text-accent-dark">{t.state === 'cancelled' ? 'cancelled' : daysUntil(t.scheduledAt)}</span>
      </div>
      <p className="text-subtle">{t.roleTitle}{known && `, ${ROUNDS[t.roundType].label.toLowerCase()}`}</p>
      <p className="num text-xs text-muted-text">{when(t.scheduledAt)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!past && <Link href={prep} className="btn bg-accent-dark px-3 text-white hover:bg-accent-text">See what they asked</Link>}
        {!past && t.companySlug && <Link href={`/company/${t.companySlug}`} className={quiet}>Company page</Link>}
        {!past && <button type="button" onClick={() => update({ state: 'cancelled' })} className={quiet}>Mark cancelled</button>}
        {past && t.state !== 'cancelled' && (
          <label className="flex items-center gap-2">
            <span className="font-medium">How did it go?</span>
            <select value={t.outcome ?? ''} onChange={(e) => update({ state: 'done', outcome: e.target.value || null })} className="h-11 rounded-sm border border-control bg-surface px-2 text-base">
              <option value="">Not set</option>
              {Object.entries(OUTCOMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
        {past && t.state !== 'cancelled' && (t.debriefed
          ? <span className="text-good-text">Debrief sent</span>
          : <Link href={`/me/debriefs/new?track=${t.id}`} className="btn bg-accent-dark px-3 text-white hover:bg-accent-text">Write a debrief</Link>)}
        {t.state === 'cancelled' && <button type="button" onClick={() => update({ state: 'scheduled' })} className={quiet}>Undo cancel</button>}
      </div>
      {error && <p role="alert" className="mt-2 text-danger-text">{error}</p>}
    </li>
  );
}

export function Interviews() {
  const company = (useSearchParams().get('company') ?? '').slice(0, 100);
  const { data, error, setData, retry } = useLoad<Track[]>('/tracks');
  const [openedAt] = useState(() => new Date().toISOString());
  const change = (t: Track) => setData((old) => old.map((o) => (o.id === t.id ? t : o)));
  const isPast = (t: Track) => t.state !== 'scheduled' || t.scheduledAt < openedAt;
  const upcoming = data?.filter((t) => !isPast(t)).sort(byDate) ?? [];
  const past = data?.filter(isPast).sort((a, b) => byDate(b, a)) ?? [];
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 gap-8">
        <div>
          <h1 className="mb-4 text-2xl font-semibold tracking-tight">My interviews</h1>
          {error && <LoadError message={error} retry={retry} />}
          {data && upcoming.length === 0 && (
            <div className="panel p-5"><p className="font-semibold">No interviews coming up.</p><p className="mt-1 text-subtle">Add one to see what that company asked in the same round.</p></div>
          )}
          {upcoming.length > 0 && <ul className="panel divide-y divide-line">{upcoming.map((t) => <Item key={t.id} track={t} past={false} onChange={change} />)}</ul>}
        </div>
        {past.length > 0 && (
          <section>
            <h2 className="mb-3 text-[17px] font-semibold tracking-tight">Past and cancelled</h2>
            <ul className="panel divide-y divide-line">{past.map((t) => <Item key={t.id} track={t} past onChange={change} />)}</ul>
          </section>
        )}
      </div>
      <AddInterview company={company} onAdded={(t) => setData((old) => [...old, t])} />
    </div>
  );
}
