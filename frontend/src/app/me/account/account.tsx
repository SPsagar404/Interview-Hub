'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { Field, FormError, useForm } from '@/components/form';
import { api, ApiError } from '@/lib/client-api';
import { handleForm } from '@/lib/forms';
import type { Me } from '@/lib/types';

const quiet = 'btn border border-control bg-surface hover:border-ink';

export function Account() {
  const { user, setUser, signOut } = useAuth();
  const router = useRouter();
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const attempt = async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      if (done) setNote({ text: done });
    } catch (e) {
      setNote({ text: e instanceof ApiError ? e.message : 'Something went wrong. Try again.', bad: true });
    }
  };
  const { errors, busy, onSubmit } = useForm(handleForm, async (values) => {
    setUser(await api<Me>('/me', 'PATCH', values));
    setNote({ text: 'Handle saved.' });
  });
  if (!user) return null;
  return (
    <div className="grid max-w-[560px] gap-8">
      <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
      <p role="status" className={note ? `-mt-4 ${note.bad ? 'text-danger-text' : 'text-good-text'}` : 'sr-only'}>{note?.text}</p>
      <section>
        <h2 className="text-[17px] font-semibold tracking-tight">Email</h2>
        <p className="mt-1 text-[15px] [overflow-wrap:anywhere]">{user.email}</p>
        <p className="text-subtle">{user.emailVerified ? 'Confirmed.' : 'Not confirmed yet. You will need to confirm it before submitting a debrief.'}</p>
        {!user.emailVerified && <button type="button" className={`${quiet} mt-3`} onClick={() => attempt(() => api('/auth/resend-verification', 'POST', {}), 'If you have not asked too often, a new link is on its way.')}>Send a new link</button>}
      </section>
      <form onSubmit={onSubmit} noValidate className="grid gap-3">
        <h2 className="text-[17px] font-semibold tracking-tight">Handle</h2>
        <FormError>{errors.form}</FormError>
        <Field label="Your handle" name="handle" defaultValue={user.handle} autoCapitalize="none" spellCheck={false} note="Never shown on a question." error={errors.handle} />
        <button disabled={busy} className={`${quiet} justify-self-start`}>Save handle</button>
      </form>
      <section>
        <h2 className="text-[17px] font-semibold tracking-tight">Ways to sign in</h2>
        <ul className="mt-1 text-subtle">
          <li>Password: {user.hasPassword ? 'set' : 'not set'}</li>
          <li>Google: {user.googleLinked ? 'connected' : 'not connected'}</li>
        </ul>
        <Link href="/forgot-password" className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">{user.hasPassword ? 'Change password' : 'Set a password'}</Link>
      </section>
      <button type="button" className={`${quiet} justify-self-start`} onClick={() => attempt(async () => { await signOut(); router.replace('/'); })}>Sign out</button>
    </div>
  );
}
