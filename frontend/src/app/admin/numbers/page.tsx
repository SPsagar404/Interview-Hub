import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Numbers } from './numbers';

export const metadata: Metadata = { title: 'Numbers', robots: { index: false, follow: false } };

export default function Page() {
  return <Suspense fallback={null}><Numbers /></Suspense>;
}
