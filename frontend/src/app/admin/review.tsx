'use client';

import { type FormEvent, useState } from 'react';
import { BadgeRow } from '@/components/badge-row';
import { Field, FormError, SelectField, TextArea } from '@/components/form';
import { LoadError } from '@/components/load-error';
import { api, ApiError } from '@/lib/client-api';
import { AI_POLICIES, formatMonth, plural, ROUND_ORDER, ROUNDS, TIERS } from '@/lib/format';
import { timeLeft } from '@/lib/forms';
import type { ModerationOptions, Question, Queue, QueuedDebrief, RoundType } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const quiet = 'btn border border-control bg-surface text-sm hover:border-ink disabled:opacity-60';

function DebriefReview({ debrief: d, options, onDone }: { debrief: QueuedDebrief; options: ModerationOptions; onDone: (message: string) => void }) {
  const [company, setCompany] = useState(d.companyMatch ?? d.companyName);
  const [tier, setTier] = useState<Question['verificationTier']>('REPORTED');
  const [round, setRound] = useState<RoundType>(d.roundType);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set(d.questions.map((q) => q.index)));
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = company.trim() !== '' && company !== d.companyMatch && !options.companies.some((c) => c.toLowerCase() === company.trim().toLowerCase());

  const send = async (body: object, message: string) => {
    setBusy(true);
    setError(null);
    try {
      const { siteUpdated } = await api<{ siteUpdated: boolean }>(`/admin/moderation/${encodeURIComponent(d.id)}/decide`, 'POST', body);
      onDone(siteUpdated ? message : `${message} Pages may take up to an hour to show it.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  };
  const publish = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void send({
      decision: 'accept', companyName: company, createCompany: form.has('createCompany'), roleId: form.get('roleId') || null, roundType: round, tier,
      proofSeen: form.has('proofSeen'), questions: [...chosen].sort((a, b) => a - b).map((index) => ({ index, categoryId: form.get(`category.${index}`) || null })),
    }, `Published ${plural(chosen.size, 'question')} from ${company}.`);
  };
  const reject = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void send({ decision: 'reject', reason: new FormData(e.currentTarget).get('reason') }, `Rejected the debrief about ${d.companyName}.`);
  };
  const toggle = (index: number) => setChosen((old) => {
    const next = new Set(old);
    if (!next.delete(index)) next.add(index);
    return next;
  });
  // What the badges will say once this is published.
  const preview = { roundType: round, askedMonth: d.askedMonth, askedMonthPrecision: 'exact' as const, verificationTier: tier, timesReported: 1, aiPolicy: d.aiPolicy, archived: false };
  const box = 'size-5 flex-none accent-accent-dark';

  return (
    <article className="panel min-w-0 p-4 sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight">{d.companyName}</h2>
      <p className="text-subtle">{d.roleTitle}, {ROUNDS[d.roundType].label.toLowerCase()}, <span className="num">{formatMonth(d.askedMonth)}</span></p>
      <p className="text-subtle">{AI_POLICIES[d.aiPolicy]}{d.durationMin && `, ${d.durationMin} minutes`}. This sender has {d.senderAccepted} accepted and {d.senderRejected} rejected.</p>
      {d.own && <p className="mt-2 text-warn-text">You sent this one. If you can, let someone else decide.</p>}
      {d.notes && <div className="mt-4 border-l-2 border-line pl-3"><h3 className="font-semibold">Private notes</h3><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{d.notes}</p></div>}

      <form onSubmit={publish} className="mt-6 grid gap-6">
        <fieldset className="min-w-0">
          <legend className="text-[17px] font-semibold tracking-tight">Questions to publish</legend>
          <p className="mt-1 text-subtle">They appear exactly as written. Leave out any that name a person or are not a real question.</p>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {d.questions.map((q) => (
              <li key={q.index} className="grid gap-2 py-3.5">
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={chosen.has(q.index)} onChange={() => toggle(q.index)} className={`mt-0.5 ${box}`} />
                  <span className="min-w-0 whitespace-pre-wrap text-[15px] leading-[1.6] [overflow-wrap:anywhere]">{q.body}</span>
                </label>
                <div className="grid gap-3 pl-8">
                  <BadgeRow question={preview} />
                  {q.known ? <p className="text-info-text">Already in the archive for this company. Publishing adds a report to it.</p> : chosen.has(q.index) && (
                    <SelectField label="Topic" name={`category.${q.index}`} defaultValue="">
                      <option value="">Not sure</option>
                      {options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </SelectField>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Field label="Company" name="company" list="companies" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={100} required />
            <datalist id="companies">{options.companies.map((c) => <option key={c} value={c} />)}</datalist>
            {isNew && <label className="mt-1 flex min-h-11 items-center gap-2.5"><input type="checkbox" name="createCompany" required className={box} />Add it as a new company</label>}
          </div>
          <SelectField label="Role" name="roleId" defaultValue={d.roleId ?? ''}>
            <option value="">Not listed</option>
            {options.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </SelectField>
          <SelectField label="Round" value={round} onChange={(e) => setRound(e.target.value as RoundType)}>
            {[...ROUND_ORDER, 'UNKNOWN' as const].map((r) => <option key={r} value={r}>{ROUNDS[r].label}</option>)}
          </SelectField>
          <div>
            <SelectField label="Evidence" value={tier} onChange={(e) => setTier(e.target.value as Question['verificationTier'])}>
              {(['REPORTED', 'UNCONFIRMED', 'VERIFIED'] as const).map((t) => <option key={t} value={t}>{TIERS[t]}</option>)}
            </SelectField>
            {tier === 'VERIFIED' && <label className="mt-1 flex min-h-11 items-center gap-2.5"><input type="checkbox" name="proofSeen" required className={box} />I saw proof of this interview and deleted it</label>}
          </div>
        </div>
        <FormError>{error}</FormError>
        <div className="flex flex-wrap gap-2">
          <button disabled={busy || chosen.size === 0} className="btn bg-accent-dark text-sm text-white hover:bg-accent-text disabled:opacity-60">Publish {plural(chosen.size, 'question')}</button>
          {!rejecting && <button type="button" disabled={busy} onClick={() => setRejecting(true)} className={quiet}>Reject</button>}
        </div>
      </form>
      {rejecting && (
        <form onSubmit={reject} className="mt-6 grid gap-3 border-t border-line pt-5">
          <TextArea label="Why are you rejecting it?" name="reason" rows={3} minLength={5} maxLength={500} required autoFocus note="The sender will read this." />
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="btn bg-danger-text text-sm text-white disabled:opacity-60">Reject debrief</button>
            <button type="button" onClick={() => setRejecting(false)} className={quiet}>Keep it</button>
          </div>
        </form>
      )}
    </article>
  );
}

export function Review() {
  const queue = useLoad<Queue>('/admin/moderation/queue');
  const options = useLoad<ModerationOptions>('/admin/moderation/options');
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const items = queue.data?.items ?? [];
  const current = items.find((d) => d.id === picked) ?? items[0];
  const error = queue.error ?? options.error;

  const done = (text: string) => {
    setMessage(text);
    setPicked(null);
    // Reload both: a decision can add a company or make another debrief's question a known one.
    void queue.retry();
    void options.retry();
    scrollTo(0, 0);
  };
  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Review debriefs</h1>
        {queue.data && <p className="text-subtle">{queue.data.total ? `${queue.data.total} waiting, oldest first.` : 'Nothing is waiting.'}</p>}
        <p role="status" className="text-good-text">{message}</p>
      </div>
      {error && <LoadError message={error} retry={() => { void queue.retry(); void options.retry(); }} />}
      {current && options.data && (
        <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav aria-label="Waiting debriefs">
            <ul className="panel max-h-56 divide-y divide-line overflow-y-auto lg:max-h-[70vh]">
              {items.map((d) => {
                const left = timeLeft(d.dueAt);
                return (
                  <li key={d.id}>
                    <button type="button" onClick={() => setPicked(d.id)} aria-current={d.id === current.id ? 'true' : undefined}
                      className="grid min-h-14 w-full px-4 py-2.5 text-left hover:bg-bg focus-visible:-outline-offset-2 aria-[current]:shadow-[inset_3px_0_var(--color-accent-dark)]">
                      <span className="truncate font-semibold">{d.companyName}</span>
                      <span className="flex justify-between gap-2 text-xs text-muted-text"><span>{ROUNDS[d.roundType].label}</span><span className={`num ${left.late ? 'text-danger-text' : ''}`}>{left.text}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
          <DebriefReview key={current.id} debrief={current} options={options.data} onDone={done} />
        </div>
      )}
    </>
  );
}
