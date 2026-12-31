'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { api, ApiError } from '@/lib/client-api';
import { useAuth } from './auth-provider';
import { FormError, TextArea } from './form';

const quiet = 'btn border border-control bg-surface hover:border-ink disabled:opacity-60';
const LATE = ' The website could not be refreshed, so pages may take up to an hour to change.';

/** Shown to admins on the question's own page. The page stays static: this decides after it loads. */
export function HideQuestion({ id, hidden = false, bare = false }: { id: string; hidden?: boolean; bare?: boolean }) {
  const { user } = useAuth();
  const [state, setState] = useState<'idle' | 'asking' | 'hidden'>(hidden ? 'hidden' : 'idle');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!user?.isAdmin) return null;

  const change = async (action: 'hide' | 'restore', reason?: FormDataEntryValue | null) => {
    setBusy(true);
    setError(null);
    try {
      const { siteUpdated } = await api<{ siteUpdated: boolean }>(`/admin/questions/${encodeURIComponent(id)}/${action}`, 'POST', action === 'hide' ? { reason } : {});
      setState(action === 'hide' ? 'hidden' : 'idle');
      setMessage((action === 'hide' ? 'Hidden from everyone.' : 'Visible again.') + (siteUpdated ? '' : LATE));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={bare ? '' : 'border-t border-line pt-5'}>
      <h2 className={bare ? 'text-[17px] font-semibold tracking-tight' : 'text-sm font-semibold'}>{bare ? 'Visibility' : 'Admin'}</h2>
      {!bare && <Link href={`/admin/questions/edit?id=${id}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">Edit or merge</Link>}
      <p role="status" className="mt-1 text-subtle">{message}</p>
      <div className="mt-2 grid gap-3">
        <FormError>{error}</FormError>
        {state === 'idle' && <button type="button" disabled={busy} onClick={() => { setMessage(''); setState('asking'); }} className={`${quiet} justify-self-start`}>Hide question</button>}
        {state === 'hidden' && <button type="button" disabled={busy} onClick={() => change('restore')} className={`${quiet} justify-self-start`}>{hidden ? 'Restore' : 'Undo'}</button>}
        {state === 'asking' && (
          <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void change('hide', new FormData(e.currentTarget).get('reason')); }} className="grid gap-3">
            <TextArea label="Why hide it?" name="reason" rows={3} minLength={5} maxLength={500} required autoFocus note="Only admins see this. You can undo it later." />
            <div className="flex flex-wrap gap-2">
              <button disabled={busy} className="btn bg-danger-text text-white disabled:opacity-60">Hide it</button>
              <button type="button" onClick={() => setState('idle')} className={quiet}>Cancel</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
