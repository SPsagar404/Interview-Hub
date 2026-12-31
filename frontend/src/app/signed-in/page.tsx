import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SignedIn } from './signed-in';

export const metadata: Metadata = { title: 'Signing in', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><SignedIn /></Suspense>;
}
