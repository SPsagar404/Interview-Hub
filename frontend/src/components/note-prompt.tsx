'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from './auth-provider';

const KEY = 'ih-notes';

/** A suggestion after the third approach note in a session. The note itself is never hidden: rule 6. */
export function NotePrompt({ id }: { id: string }) {
  const { status } = useAuth();
  const path = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    void Promise.resolve().then(() => {
      try {
        const saved = sessionStorage.getItem(KEY);
        if (saved === 'dismissed') return;
        const seen = new Set((saved ?? '').split(',').filter(Boolean)).add(id);
        sessionStorage.setItem(KEY, [...seen].join(','));
        setShow(seen.size >= 3);
      } catch { /* storage is off: no prompt */ }
    });
  }, [id]);
  if (!show || status !== 'out') return null;
  const dismiss = () => {
    setShow(false);
    try { sessionStorage.setItem(KEY, 'dismissed'); } catch { /* storage is off */ }
  };
  return (
    <aside aria-label="Create an account" className="panel mt-5 flex max-w-[72ch] flex-wrap items-center justify-between gap-3 p-4">
      <p className="text-subtle">Preparing for something? An account keeps your saved questions and interview dates.</p>
      <span className="flex gap-2">
        <Link href={`/register?next=${encodeURIComponent(path)}`} className="btn bg-accent-dark text-white hover:bg-accent-text">Create account</Link>
        <button type="button" onClick={dismiss} className="btn border border-control bg-surface hover:border-ink">Not now</button>
      </span>
    </aside>
  );
}
