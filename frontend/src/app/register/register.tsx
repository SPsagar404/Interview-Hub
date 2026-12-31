'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { AuthCard, Field, FormError, Submit, useForm } from '@/components/form';
import { GoogleButton } from '@/components/google-button';
import { api, ApiError } from '@/lib/client-api';
import { registerForm, safeNext } from '@/lib/forms';
import type { Session } from '@/lib/types';

export function Register() {
  const next = safeNext(useSearchParams().get('next'));
  const router = useRouter();
  const { accept } = useAuth();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { errors, busy, onSubmit } = useForm(registerForm, async (values) => {
    await api('/auth/register', 'POST', values);
    try {
      accept(await api<Session>('/auth/login', 'POST', { email: values.email, password: values.password }));
      router.replace(next);
    } catch (error) {
      // The email already had an account with another password. The email we sent explains.
      if (!(error instanceof ApiError && error.status === 401)) throw error;
      setSentTo(values.email);
    }
  });
  if (sentTo) {
    return (
      <AuthCard title="Check your email" lead={<>We sent the next step to <b className="font-semibold text-ink">{sentTo}</b>.</>}>
        <Link href="/sign-in" className="btn border border-control bg-surface text-sm hover:border-ink">Go to sign in</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Create account" lead="Reading is free without one. An account saves questions and tracks your interviews.">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormError>{errors.form}</FormError>
        <Field label="Email" name="email" type="email" autoComplete="username" error={errors.email} />
        <Field label="Handle" name="handle" autoComplete="nickname" autoCapitalize="none" spellCheck={false} note="Only you see this. It is never shown on a question." error={errors.handle} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" note="At least 10 characters." error={errors.password} />
        <Submit busy={busy}>Create account</Submit>
      </form>
      <GoogleButton next={next} />
      <p className="text-subtle">Have an account? <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">Sign in</Link></p>
    </AuthCard>
  );
}
