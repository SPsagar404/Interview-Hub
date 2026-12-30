import type { Metadata } from 'next';
import { Suspense } from 'react';
import { EditQuestion } from './edit-question';

export const metadata: Metadata = { title: 'Edit question', robots: { index: false, follow: false } };

export default function Page() {
  return <Suspense fallback={null}><EditQuestion /></Suspense>;
}
