'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { AuthCard, Field, FormError, Submit, useForm } from '@/components/form';
import { GoogleButton } from '@/components/google-button';
import { api } from '@/lib/client-api';
import { safeNext, signInForm } from '@/lib/forms';
import type { Session } from '@/lib/types';

const FAILURES: Record<string, string> = {
  google: 'Google sign-in did not finish. Try again.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_email: 'Google has not confirmed the email on that account, so it cannot be used here.',
  use_password: 'You already have an account with that email. Sign in with your password.',
};

export function SignIn() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const router = useRouter();
  const { accept } = useAuth();
  const { errors, busy, onSubmit } = useForm(signInForm, async (values) => {
    accept(await api<Session>('/auth/login', 'POST', values));
    router.replace(next);
  });
  return (
    <AuthCard title="Sign in" lead="Save questions and keep track of your interviews.">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormError>{errors.form ?? FAILURES[params.get('error') ?? '']}</FormError>
        <Field label="Email" name="email" type="email" autoComplete="username" error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} />
        <Submit busy={busy}>Sign in</Submit>
      </form>
      <GoogleButton next={next} />
      <div className="flex flex-wrap justify-between gap-x-4">
        <Link href="/forgot-password" className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">Forgot your password?</Link>
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">Create an account</Link>
      </div>
    </AuthCard>
  );
}
