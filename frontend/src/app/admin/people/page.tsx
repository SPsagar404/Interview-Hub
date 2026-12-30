import type { Metadata } from 'next';
import { Suspense } from 'react';
import { People } from './people';

export const metadata: Metadata = { title: 'People', robots: { index: false, follow: false } };

export default function Page() {
  return <Suspense fallback={null}><People /></Suspense>;
}
