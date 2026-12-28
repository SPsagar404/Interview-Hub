import type { Metadata } from 'next';
import { Hidden } from './hidden';

export const metadata: Metadata = { title: 'Hidden questions', robots: { index: false, follow: false } };

export default function Page() {
  return <Hidden />;
}
