'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdminHead, type Note, saved, solid, Status } from '@/components/admin-ui';
import { Field, FormError, SelectField, TextArea, useForm } from '@/components/form';
import { LoadError } from '@/components/load-error';
import { api } from '@/lib/client-api';
import { AI_POLICIES, formatMonth, monthsBefore, ROUND_ORDER, ROUNDS, TIERS } from '@/lib/format';
import { addQuestionForm } from '@/lib/forms';
import type { ModerationOptions } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export function NewQuestion() {
  const { data: options, error, retry } = useLoad<ModerationOptions>('/admin/moderation/options');
  const [now] = useState(() => new Date());
  const [note, setNote] = useState<Note | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);
  const { errors, busy, onSubmit } = useForm(addQuestionForm, async (values, form) => {
    setNote(null);
    const added = await api<{ id: string; duplicate: boolean; siteUpdated: boolean }>('/admin/questions', 'POST', values);
    setNote({ text: saved(added.duplicate ? 'We already had this question, so it now has one more report.' : 'Added.', added.siteUpdated) });
    setLastId(added.id);
    (form.elements.namedItem('body') as HTMLTextAreaElement).value = ''; // the rest is usually the same for the next one
  });
  return (
    <div className="max-w-[720px]">
      <AdminHead title="Add a question" lead={<>For questions somebody posted in public. Your own interviews go through <Link href="/me/debriefs/new" className="font-medium text-accent-dark underline">a debrief</Link>.</>} />
      {error && <LoadError message={error} retry={retry} />}
      <Status note={note} />
      {lastId && <p className="mb-4"><Link href={`/admin/questions/edit?id=${lastId}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">Edit the one you just added</Link></p>}
      {options && (
        <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="empty:hidden sm:col-span-2"><FormError>{errors.form}</FormError></div>
          <TextArea className="sm:col-span-2" label="Question" name="body" rows={3} maxLength={1000} note="Copy it exactly as it was posted. It cannot be changed later." error={errors.body} />
          <div className="sm:col-span-2"><Field label="Link to the post" name="sourceUrl" type="url" inputMode="url" maxLength={500} error={errors.sourceUrl} /></div>
          <div>
            <Field label="Company" name="companyName" list="companies" maxLength={100} error={errors.companyName} />
            <datalist id="companies">{options.companies.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <SelectField label="Role" name="roleId"><option value="">Not known</option>{options.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</SelectField>
          <SelectField label="Round" name="roundType" defaultValue="UNKNOWN"><option value="UNKNOWN">{ROUNDS.UNKNOWN.label}</option>{ROUND_ORDER.map((r) => <option key={r} value={r}>{ROUNDS[r].label}</option>)}</SelectField>
          <SelectField label="Month asked" name="askedMonth" error={errors.askedMonth}><option value="">Choose one</option>{Array.from({ length: 60 }, (_, i) => monthsBefore(now, i)).map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}</SelectField>
          <SelectField label="Topic" name="categoryId"><option value="">Not sure</option>{options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
          <SelectField label="AI tools" name="aiPolicy" defaultValue="UNKNOWN">{Object.entries(AI_POLICIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectField>
          <SelectField label="Evidence" name="tier">{(['REPORTED', 'UNCONFIRMED'] as const).map((t) => <option key={t} value={t}>{TIERS[t]}</option>)}</SelectField>
          <div className="sm:col-span-2"><button disabled={busy} className={solid}>Add question</button></div>
        </form>
      )}
    </div>
  );
}
