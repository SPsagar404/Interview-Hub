import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Debriefs } from './debriefs';

export const metadata: Metadata = { title: 'My debriefs', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><Debriefs /></Suspense>;
}
