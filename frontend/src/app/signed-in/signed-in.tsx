'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/components/auth-provider';
import { AuthCard } from '@/components/form';
import { safeNext } from '@/lib/forms';

/** Where Google sign-in lands. The cookie is already set, so this only picks up the session. */
export function SignedIn() {
  const next = safeNext(useSearchParams().get('next'));
  const router = useRouter();
  const { restore } = useAuth();
  useEffect(() => {
    void restore().then((ok) => router.replace(ok ? next : '/sign-in?error=google'));
  }, [restore, router, next]);
  return <AuthCard title="Signing you in">{null}</AuthCard>;
}
