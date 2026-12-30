import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NewQuestion } from './new-question';

export const metadata: Metadata = { title: 'Add a question', robots: { index: false, follow: false } };

export default function Page() {
  return <Suspense fallback={null}><NewQuestion /></Suspense>;
}
