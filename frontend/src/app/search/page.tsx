import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Results } from './results';

export const metadata: Metadata = { title: 'Search questions', robots: { index: false, follow: true } };

export default function SearchPage() {
  return <Suspense fallback={<div className="min-h-dvh" />}><Results /></Suspense>;
}
