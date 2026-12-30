import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Questions } from './questions';

export const metadata: Metadata = { title: 'Manage questions', robots: { index: false, follow: false } };

export default function Page() {
  return <Suspense fallback={null}><Questions /></Suspense>;
}
