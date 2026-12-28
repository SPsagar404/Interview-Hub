'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from './auth-provider';

export function SaveButton({ id, className = '' }: { id: string; className?: string }) {
  const { status, savedIds, toggleSaved } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [failed, setFailed] = useState(false);
  const saved = savedIds.has(id);

  const click = async () => {
    if (status !== 'in') return router.push(`/sign-in?next=${encodeURIComponent(path)}`);
    setFailed(false);
    await toggleSaved(id).catch(() => setFailed(true));
  };

  return (
    <span className={`flex flex-none items-center ${className}`}>
      {failed && <span role="alert" className="text-xs text-danger-text">Not saved</span>}
      <button type="button" onClick={click} aria-pressed={saved} aria-label="Save question" title={saved ? 'Saved' : 'Save'}
        className={`grid size-11 place-items-center rounded-sm hover:text-accent-dark ${saved ? 'text-accent-dark' : 'text-muted-text'}`}>
        <svg viewBox="0 0 18 18" className="size-[18px]" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4.500 2.500h9v13L9 12l-4.500 3.500z" /></svg>
      </button>
    </span>
  );
}
