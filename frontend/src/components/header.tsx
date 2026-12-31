'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from './auth-provider';

const NAV = [
  { href: '/companies', label: 'Companies', match: /^\/compan/ },
  { href: '/roles', label: 'Roles', match: /^\/roles?(\/|$)/ },
  { href: '/topics', label: 'Topics', match: /^\/topics?(\/|$)/ },
  { href: '/practice', label: 'Practice', match: /^\/practice/ },
  { href: '/contribute', label: 'Contribute', match: /^\/contribute/ },
];

export function Header() {
  const path = usePathname();
  const { status } = useAuth();
  return (
    <header className="border-b border-line bg-surface">
      <div className="wrap flex flex-wrap items-center justify-between pt-1.5 md:min-h-[60px] md:flex-nowrap md:gap-3 md:pt-0 lg:gap-7">
        <Link href="/" className="flex min-h-11 flex-none items-center gap-2 text-base font-semibold tracking-tight">
          <svg viewBox="0 0 22 22" className="size-[22px]" aria-hidden="true"><rect width="22" height="22" rx="4" className="fill-accent-dark" /><path d="M6 6v10M16 6v10M6 11h10" stroke="#fff" strokeWidth="2.2" /></svg>
          Interview Hub
        </Link>
        <nav aria-label="Main" className="order-last flex w-full justify-between md:order-none md:w-auto md:flex-1 md:justify-start md:gap-1">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={n.match.test(path) ? 'page' : undefined}
              className="flex min-h-11 items-center px-1 font-medium text-subtle hover:text-accent-dark aria-[current]:text-accent-dark aria-[current]:shadow-[inset_0_-2px_currentColor] md:px-2.5 lg:px-3">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-none items-center">
          {status === 'in' ? (
            <>
              <Link href="/me/saved" className="btn px-2.5 text-subtle hover:text-ink sm:px-4">Saved</Link>
              <Link href="/me/interviews" className="btn border border-control px-3 hover:border-ink sm:px-4">My interviews</Link>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="btn px-2.5 text-subtle hover:text-ink sm:px-4">Sign in</Link>
              <Link href="/register" className="btn bg-accent-dark px-3 text-white hover:bg-accent-text sm:px-4">Create account</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
