import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NewDebrief } from './new-debrief';

export const metadata: Metadata = { title: 'Write a debrief', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><NewDebrief /></Suspense>;
}
