import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Catalog } from './catalog';

export const metadata: Metadata = { title: 'Companies, roles and topics', robots: { index: false, follow: false } };

export default function Page() {
  return <Suspense fallback={null}><Catalog /></Suspense>;
}
