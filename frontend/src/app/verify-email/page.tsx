import type { Metadata } from 'next';
import { Suspense } from 'react';
import { VerifyEmail } from './verify-email';

export const metadata: Metadata = { title: 'Confirm your email', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><VerifyEmail /></Suspense>;
}
