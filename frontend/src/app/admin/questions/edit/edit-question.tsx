'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { AdminHead, type Note, problem, quiet, saved, solid, Status, STATUSES, tick } from '@/components/admin-ui';
import { Answer } from '@/components/answer';
import { BadgeRow } from '@/components/badge-row';
import { RolePicker, SelectField } from '@/components/form';
import { HideQuestion } from '@/components/hide-question';
import { LoadError } from '@/components/load-error';
import { api } from '@/lib/client-api';
import { AI_POLICIES, ROUND_ORDER, ROUNDS, TIERS } from '@/lib/format';
import { countWords } from '@/lib/forms';
import type { AdminQuestion, ModerationOptions } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const h2 = 'text-[17px] font-semibold tracking-tight';
type Saved = { siteUpdated: boolean };

function Editor({ data: d, options, reload }: { data: AdminQuestion; options: ModerationOptions; reload: () => Promise<void> }) {
  const router = useRouter();
  const path = `/admin/questions/${encodeURIComponent(d.id)}`;
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [tier, setTier] = useState<string>(d.question.verificationTier);
  const [text, setText] = useState(d.note ?? '');
  const [target, setTarget] = useState<string | null>(null);
  const words = countWords(text);
  const [answer, setAnswer] = useState(d.answer ?? '');
  const answerDone = d.answerReviewed && answer.trim() === (d.answer ?? '');

  const run = async (work: () => Promise<Saved>, done: string, after: () => unknown = reload) => {
    setBusy(true);
    setNote(null);
    try {
      const { siteUpdated } = await work();
      await after();
      setNote({ text: saved(done, siteUpdated) });
    } catch (e) {
      setNote({ text: problem(e), bad: true });
    } finally {
      setBusy(false);
      scrollTo(0, 0);
    }
  };
  const saveLabels = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(() => api<Saved>(path, 'PATCH', {
      roundType: f.get('roundType'), aiPolicy: f.get('aiPolicy'), categoryId: f.get('categoryId') || null, roleIds: f.getAll('roleIds'),
      verificationTier: tier, proofSeen: f.has('proofSeen') || d.question.verificationTier === 'VERIFIED',
    }), 'Labels saved.');
  };
  return (
    <>
      <AdminHead title="Edit question" lead={`${d.question.company?.name ?? 'Company unknown'}, ${STATUSES[d.question.status].toLowerCase()}`}
        action={(d.question.status === 'LIVE' || d.question.status === 'ARCHIVED') && <Link href={`/question/${d.id}`} className={quiet}>See its page</Link>} />
      <Status note={note} />
      <div className="panel p-4 sm:p-5">
        <p className="max-w-[78ch] whitespace-pre-wrap text-[15px] leading-[1.6] [overflow-wrap:anywhere]">{d.question.body}</p>
        <BadgeRow question={d.question} className="mt-3" />
        <p className="mt-3 text-xs text-muted-text">The wording is what was reported, so it cannot be changed. Hide the question if it should not be public.</p>
      </div>
      <div className="mt-8 grid items-start gap-9 lg:grid-cols-2">
        <form onSubmit={saveLabels} className="grid gap-4 sm:grid-cols-2">
          <h2 className={`${h2} sm:col-span-2`}>Labels</h2>
          <SelectField label="Round" name="roundType" defaultValue={d.roundType}>{[...ROUND_ORDER, 'UNKNOWN' as const].map((r) => <option key={r} value={r}>{ROUNDS[r].label}</option>)}</SelectField>
          <SelectField label="Topic" name="categoryId" defaultValue={d.categoryId ?? ''}><option value="">Not sure</option>{options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
          <SelectField label="AI tools" name="aiPolicy" defaultValue={d.aiPolicy}>{Object.entries(AI_POLICIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectField>
          <SelectField label="Evidence" value={tier} onChange={(e) => setTier(e.target.value)}>{Object.entries(TIERS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectField>
          {tier === 'VERIFIED' && d.question.verificationTier !== 'VERIFIED' && <label className="flex min-h-11 items-center gap-2.5 sm:col-span-2"><input type="checkbox" name="proofSeen" required className={tick} />I saw proof of this interview and deleted it</label>}
          <RolePicker roles={options.roles} chosen={d.roleIds} />
          <div className="sm:col-span-2"><button disabled={busy} className={solid}>Save labels</button></div>
        </form>
        <form onSubmit={(e) => { e.preventDefault(); void run(() => api<Saved>(`${path}/note`, 'PUT', { body: text.trim() || null }), text.trim() ? 'Approach note saved.' : 'Approach note taken away.'); }} className="grid gap-3">
          <h2 className={h2}><label htmlFor="approach">Approach note</label></h2>
          <p id="approach-help" className="text-subtle">What a strong answer does, the trade-off being tested and the usual mistake. Not a full solution.</p>
          <textarea id="approach" aria-describedby="approach-help approach-count" rows={7} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-sm border border-control bg-surface px-3 py-2.5 text-base leading-[1.6]" />
          <p id="approach-count" className={`num text-xs ${words && (words < 80 || words > 150) ? 'text-danger-text' : 'text-muted-text'}`}>{words} words, needs 80 to 150</p>
          <button disabled={busy || text.trim() === (d.note ?? '') || (words > 0 && (words < 80 || words > 150))} className={`${solid} justify-self-start`}>Save note</button>
        </form>
        <form className="grid min-w-0 gap-3 lg:col-span-2" onSubmit={(e) => { e.preventDefault(); void run(() => api<Saved>(`${path}/answer`, 'PUT', { body: answer.trim() || null }), answer.trim() ? 'Answer saved and marked as checked.' : 'Answer taken away.'); }}>
          <h2 className={h2}><label htmlFor="answer">Full answer</label></h2>
          <p id="answer-help" className="text-subtle">Every company that asked this same question shares it. Saving says that you checked it. Leave an empty line between paragraphs, start list items with a dash and a space, use **bold** and `code`, and put longer code between two lines of ```.</p>
          <textarea id="answer" aria-describedby="answer-help" rows={14} maxLength={20000} value={answer} onChange={(e) => setAnswer(e.target.value)} spellCheck={false} className="w-full rounded-sm border border-control bg-surface px-3 py-2.5 font-mono text-[13px] leading-[1.65] max-sm:text-base" />
          <button disabled={busy || answerDone || (!answer.trim() && !d.answer)} className={`${solid} justify-self-start`}>{answer.trim() || !d.answer ? 'Save answer' : 'Take answer away'}</button>
          {answer.trim() && <details className="panel min-w-0 p-4"><summary className="flex min-h-11 cursor-pointer items-center font-medium">Preview</summary><Answer source={answer} reviewed /></details>}
        </form>
        <section className="min-w-0">
          <h2 className={h2}>Merge into another question</h2>
          <p className="mt-1 text-subtle">Use this when two questions are the same one in different words. Reports and saves move to the one you choose, and this page leads there.</p>
          {d.similar.length === 0 ? <p className="mt-3">No other questions from this company.</p> : (
            <form onSubmit={(e) => { e.preventDefault(); if (target) void run(() => api<Saved>(`${path}/merge`, 'POST', { intoId: target }), 'Merged.', () => router.replace(`/admin/questions/edit?id=${target}`)); }} className="mt-3 grid gap-3">
              <fieldset className="min-w-0">
                <legend className="font-medium">Closest wording first</legend>
                <ul className="mt-2 divide-y divide-line border-y border-line">
                  {d.similar.map((q) => (
                    <li key={q.id}>
                      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-3">
                        <input type="radio" name="into" checked={target === q.id} onChange={() => setTarget(q.id)} className={tick} />
                        <span className="min-w-0"><span className="block leading-[1.6] [overflow-wrap:anywhere]">{q.body}</span></span>
                      </label>
                      <BadgeRow question={q} className="pb-3 pl-8" />
                    </li>
                  ))}
                </ul>
              </fieldset>
              {target && <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" required className={tick} />I know a merge cannot be undone</label>}
              <button disabled={busy || !target} className="btn justify-self-start bg-danger-text text-white disabled:opacity-60">Merge</button>
            </form>
          )}
        </section>
        <div className="grid gap-7">
          <HideQuestion id={d.id} hidden={d.question.status === 'HELD'} bare />
          <section>
            <h2 className={h2}>History</h2>
            {d.history.length === 0 ? <p className="mt-1 text-subtle">No admin has changed this question.</p> : (
              <ul className="mt-2 grid gap-2">
                {d.history.map((h) => <li key={h.at + h.action} className="[overflow-wrap:anywhere]"><span className="num text-muted-text">{new Date(h.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span> {h.action}{h.reason && `: ${h.reason}`}</li>)}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function ById({ id }: { id: string }) {
  const question = useLoad<AdminQuestion>(`/admin/questions/${encodeURIComponent(id)}`);
  const options = useLoad<ModerationOptions>('/admin/moderation/options');
  const error = question.error ?? options.error;
  if (error) return <><AdminHead title="Edit question" /><LoadError message={error} retry={() => { void question.retry(); void options.retry(); }} /></>;
  if (!question.data || !options.data) return <h1 className="sr-only">Edit question</h1>;
  return <Editor data={question.data} options={options.data} reload={question.retry} />;
}

export function EditQuestion() {
  const id = useSearchParams().get('id') ?? '';
  return <ById key={id} id={id} />;
}
