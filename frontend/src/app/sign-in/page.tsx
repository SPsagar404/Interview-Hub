import type { Metadata } from 'next';
import Link from 'next/link';
import { ProsePage } from '@/components/prose-page';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: true } };

export default function SignIn() {
  return (
    <ProsePage title="Sign in" lead="Accounts are not open yet. Every question is free to read without one.">
      <p><Link href="/companies" className="btn bg-accent-dark text-[13px] text-white hover:bg-accent-text">Browse companies</Link></p>
    </ProsePage>
  );
}
