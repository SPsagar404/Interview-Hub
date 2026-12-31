'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { Field, FormError, SelectField, TextArea, useForm } from '@/components/form';
import { LoadError } from '@/components/load-error';
import { api } from '@/lib/client-api';
import { AI_POLICIES, formatMonth, monthsBefore, ROUND_ORDER, ROUNDS } from '@/lib/format';
import { debriefForm } from '@/lib/forms';
import type { MyDebrief, Track } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const MAX_QUESTIONS = 10;

/** The viewer's own month. Shifting by the offset turns their local date into a UTC one. */
const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);

const read = (data: FormData) => ({
  ...Object.fromEntries(data),
  questions: [...data.entries()].filter(([name]) => name.startsWith('questions.')).map(([, value]) => value),
});

function DebriefForm({ track }: { track?: Track }) {
  const router = useRouter();
  const [now] = useState(localNow);
  // Each box keeps its own key, so removing one in the middle does not move the text of the others.
  const [boxes, setBoxes] = useState([0]);
  const { errors, busy, onSubmit } = useForm(debriefForm, async (values) => {
    await api<MyDebrief>('/debriefs', 'POST', { ...values, trackId: track?.id });
    router.replace('/me/debriefs?sent');
  }, read);
  const round = track && track.roundType !== 'UNKNOWN' ? track.roundType : '';
  const month = track?.scheduledAt.slice(0, 7);
  const months = Array.from({ length: 36 }, (_, i) => monthsBefore(now, i));
  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-[720px] gap-7">
      <FormError>{errors.form}</FormError>
      <section className="grid gap-4 sm:grid-cols-2">
        <h2 className="text-[17px] font-semibold tracking-tight sm:col-span-2">The interview</h2>
        <Field label="Company" name="companyName" defaultValue={track?.companyName} maxLength={100} error={errors.companyName} />
        <Field label="Role" name="roleTitle" defaultValue={track?.roleTitle} maxLength={100} error={errors.roleTitle} />
        <SelectField label="Round" name="roundType" defaultValue={round} error={errors.roundType}>
          <option value="">Choose one</option>
          {ROUND_ORDER.map((r) => <option key={r} value={r}>{ROUNDS[r].label}</option>)}
        </SelectField>
        <SelectField label="Month" name="askedMonth" defaultValue={month && months.includes(month) ? month : ''} error={errors.askedMonth}>
          <option value="">Choose one</option>
          {months.map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
        </SelectField>
        <SelectField label="AI tools" name="aiPolicy" defaultValue="UNKNOWN">
          <option value="UNKNOWN">They did not say</option>
          {(['ALLOWED', 'EXPECTED', 'PROHIBITED'] as const).map((p) => <option key={p} value={p}>{AI_POLICIES[p]}</option>)}
        </SelectField>
        <Field label="Length in minutes (optional)" name="durationMin" inputMode="numeric" error={errors.durationMin} />
      </section>
      <section className="grid gap-4">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight">What they asked</h2>
          <p className="mt-1 text-subtle">One question in each box, as closely as you remember it. We publish your words unchanged, so leave out names.</p>
        </div>
        {boxes.map((key, i) => (
          <div key={key}>
            <TextArea label={`Question ${i + 1}`} name={`questions.${i}`} rows={3} maxLength={1000} error={errors[`questions.${i}`]} />
            {boxes.length > 1 && <button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => setBoxes(boxes.filter((k) => k !== key))} className="min-h-11 font-medium text-danger-text hover:underline">Remove</button>}
          </div>
        ))}
        {boxes.length < MAX_QUESTIONS && <button type="button" onClick={() => setBoxes([...boxes, Math.max(...boxes) + 1])} className="btn justify-self-start border border-control bg-surface hover:border-ink">Add another question</button>}
      </section>
      <TextArea label="Anything else? (optional)" name="notes" rows={4} maxLength={5000} note="Only moderators read this. It is never published." error={errors.notes} />
      <button disabled={busy} className="btn justify-self-start bg-accent-dark px-6 text-sm text-white hover:bg-accent-text disabled:opacity-60">Send debrief</button>
    </form>
  );
}

function FromTrack({ id }: { id: string }) {
  const { data, error, retry } = useLoad<Track[]>('/tracks');
  if (error) return <LoadError message={error} retry={retry} />;
  return data ? <DebriefForm track={data.find((t) => t.id === id && !t.debriefed)} /> : null;
}

export function NewDebrief() {
  const { user } = useAuth();
  const track = useSearchParams().get('track');
  return (
    <>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">Write a debrief</h1>
      {!user?.emailVerified ? (
        <div className="panel max-w-[720px] p-5">
          <p className="font-semibold">Confirm your email first.</p>
          <p className="mt-1 text-subtle">It keeps made-up reports out. Open the link we emailed you, or <Link href="/me/account" className="font-medium text-accent-dark underline">ask for a new one</Link>.</p>
        </div>
      ) : track ? <FromTrack id={track} /> : <DebriefForm />}
    </>
  );
}
