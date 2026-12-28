import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ForgotPassword } from './forgot-password';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><ForgotPassword /></Suspense>;
}
