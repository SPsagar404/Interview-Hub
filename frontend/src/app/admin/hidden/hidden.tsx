'use client';

import { useState } from 'react';
import { BadgeRow } from '@/components/badge-row';
import { LoadError } from '@/components/load-error';
import { api, ApiError } from '@/lib/client-api';
import { roleNames } from '@/lib/format';
import type { HiddenQuestion } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export function Hidden() {
  const { data, error, setData, retry } = useLoad<HiddenQuestion[]>('/admin/questions/hidden');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const restore = async (id: string) => {
    setBusy(id);
    try {
      const { siteUpdated } = await api<{ siteUpdated: boolean }>(`/admin/questions/${encodeURIComponent(id)}/restore`, 'POST', {});
      setData((old) => old.filter((h) => h.question.id !== id));
      setMessage({ text: siteUpdated ? 'Visible again.' : 'Restored. Pages may take up to an hour to show it.' });
    } catch (e) {
      setMessage({ text: e instanceof ApiError ? e.message : 'Something went wrong. Try again.', bad: true });
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Hidden questions</h1>
      <p className="text-subtle">Nobody can see these, but nothing was deleted.</p>
      <p role="status" className={`mb-4 ${message?.bad ? 'text-danger-text' : 'text-good-text'}`}>{message?.text}</p>
      {error && <LoadError message={error} retry={retry} />}
      {data?.length === 0 && <p className="panel p-5 font-semibold">No hidden questions.</p>}
      {data && data.length > 0 && (
        <ul className="panel divide-y divide-line">
          {data.map(({ question: q, reason, hiddenAt }) => (
            <li key={q.id} className="p-4 sm:px-5">
              <p className="text-xs text-muted-text"><span className="font-semibold text-ink">{q.company?.name ?? 'Company unknown'}</span>, {roleNames(q.roles)}</p>
              <h2 className="mt-0.5 mb-2.5 max-w-[78ch] text-[15px] leading-[1.6] [overflow-wrap:anywhere]">{q.body}</h2>
              <BadgeRow question={q} />
              <p className="mt-3 text-subtle">{hiddenAt && `Hidden ${new Date(hiddenAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. `}{reason && `Reason: ${reason}`}</p>
              <button type="button" disabled={busy === q.id} onClick={() => restore(q.id)} className="btn mt-3 border border-control bg-surface hover:border-ink disabled:opacity-60">Restore</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
