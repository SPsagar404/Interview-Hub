import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Review } from './review';

export const metadata: Metadata = { title: 'Review debriefs', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><Review /></Suspense>;
}
