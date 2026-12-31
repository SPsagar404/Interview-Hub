'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { AuthCard, FormError } from '@/components/form';
import { api, ApiError } from '@/lib/client-api';
import { useLinkToken } from '@/lib/use-link-token';

/** Needs a click: mail scanners open links, and would use up a link that worked by itself. */
export function VerifyEmail() {
  const token = useLinkToken();
  const { user, setUser } = useAuth();
  const [state, setState] = useState<{ done?: boolean; busy?: boolean; error?: string }>({});
  const confirm = async () => {
    setState({ busy: true });
    try {
      await api('/auth/verify-email', 'POST', { token });
      if (user) setUser({ ...user, emailVerified: true });
      setState({ done: true });
    } catch (e) {
      setState({ error: e instanceof ApiError ? e.message : 'Something went wrong. Try again.' });
    }
  };
  if (state.done) {
    return (
      <AuthCard title="Email confirmed" lead="Thank you. Your account is ready.">
        <Link href={user ? '/me/interviews' : '/sign-in'} className="btn bg-accent-dark text-sm text-white hover:bg-accent-text">{user ? 'Go to my interviews' : 'Sign in'}</Link>
      </AuthCard>
    );
  }
  const missing = token === '';
  return (
    <AuthCard title="Confirm your email" lead={missing ? undefined : 'One click and you are done.'}>
      <FormError>{missing ? 'This link is not complete. Open it again from the email.' : state.error}</FormError>
      {!missing && !state.error && <button type="button" onClick={confirm} disabled={!token || state.busy} className="btn bg-accent-dark text-sm text-white hover:bg-accent-text disabled:opacity-60">Confirm email</button>}
      {(missing || state.error) && <p className="text-subtle">You can ask for a new link on your <Link href="/me/account" className="font-medium text-accent-dark underline">account page</Link>.</p>}
    </AuthCard>
  );
}
