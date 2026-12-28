'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useAuth } from '@/components/auth-provider';

const TABS = [['/me/interviews', 'Interviews'], ['/me/saved', 'Saved'], ['/me/debriefs', 'Debriefs'], ['/me/account', 'Account']] as const;

export default function MeLayout({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (status === 'out') router.replace(`/sign-in?next=${encodeURIComponent(path + location.search)}`);
  }, [status, path, router]);
  return (
    <>
      <nav aria-label="Your account" className="border-b border-line bg-surface">
        <ul className="wrap flex gap-5 overflow-x-auto">
          {[...TABS, ...(user?.isAdmin ? [['/admin', 'Review'] as const] : [])].map(([href, label]) => (
            <li key={href}>
              <Link href={href} aria-current={path.startsWith(href) ? 'page' : undefined} className="flex min-h-12 items-center whitespace-nowrap font-medium text-subtle hover:text-accent-dark focus-visible:-outline-offset-2 aria-[current]:text-accent-dark aria-[current]:shadow-[inset_0_-2px_currentColor]">{label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="wrap min-h-[60vh] pt-7">{status === 'in' ? children : <h1 className="sr-only">Loading your account</h1>}</div>
    </>
  );
}
