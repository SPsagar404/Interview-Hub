'use client';

import { useState } from 'react';
import { AuthCard, Field, FormError, Submit, useForm } from '@/components/form';
import { api } from '@/lib/client-api';
import { emailForm } from '@/lib/forms';

export function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const { errors, busy, onSubmit } = useForm(emailForm, async (values) => {
    await api('/auth/forgot', 'POST', values);
    setSent(true);
  });
  if (sent) return <AuthCard title="Check your email" lead="If that address has an account, a link to choose a new password is on its way. It works for one hour.">{null}</AuthCard>;
  return (
    <AuthCard title="Reset your password" lead="We will email you a link to choose a new one.">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormError>{errors.form}</FormError>
        <Field label="Email" name="email" type="email" autoComplete="username" error={errors.email} />
        <Submit busy={busy}>Email me a link</Submit>
      </form>
    </AuthCard>
  );
}
