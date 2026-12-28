import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Register } from './register';

export const metadata: Metadata = { title: 'Create account', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><Register /></Suspense>;
}
