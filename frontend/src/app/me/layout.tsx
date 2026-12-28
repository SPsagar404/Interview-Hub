'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useAuth } from '@/components/auth-provider';
import { Tabs } from '@/components/tabs';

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
      <Tabs label="Your account" items={[...TABS, ...(user?.isAdmin ? [['/admin', 'Review'] as const] : [])].map(([href, label]) => ({ href, label, current: path.startsWith(href) }))} />
      <div className="wrap min-h-[60vh] pt-7">{status === 'in' ? children : <h1 className="sr-only">Loading your account</h1>}</div>
    </>
  );
}
