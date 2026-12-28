import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPassword } from './reset-password';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><ResetPassword /></Suspense>;
}
