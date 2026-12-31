import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Interviews } from './interviews';

export const metadata: Metadata = { title: 'My interviews', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function Page() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><Interviews /></Suspense>;
}
