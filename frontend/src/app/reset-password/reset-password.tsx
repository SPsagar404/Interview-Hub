'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AuthCard, Field, FormError, Submit, useForm } from '@/components/form';
import { api } from '@/lib/client-api';
import { passwordForm } from '@/lib/forms';
import { useLinkToken } from '@/lib/use-link-token';

export function ResetPassword() {
  const token = useLinkToken();
  const [done, setDone] = useState(false);
  const { errors, busy, onSubmit } = useForm(passwordForm, async ({ password }) => {
    await api('/auth/reset', 'POST', { token, password });
    setDone(true);
  });
  if (done) {
    return (
      <AuthCard title="Password changed" lead="You have been signed out everywhere else.">
        <Link href="/sign-in" className="btn bg-accent-dark text-sm text-white hover:bg-accent-text">Sign in</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Choose a new password">
      {token === '' ? <FormError>This link is not complete. Open it again from the email.</FormError> : (
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <FormError>{errors.form}</FormError>
          <Field label="New password" name="password" type="password" autoComplete="new-password" note="At least 10 characters." error={errors.password} />
          <Submit busy={busy || !token}>Change password</Submit>
        </form>
      )}
      <Link href="/forgot-password" className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">Get a new link</Link>
    </AuthCard>
  );
}
