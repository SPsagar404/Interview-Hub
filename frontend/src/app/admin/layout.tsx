'use client';

import { notFound, usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useAuth } from '@/components/auth-provider';
import { Tabs } from '@/components/tabs';

const TABS = [['/admin', 'Review'], ['/admin/questions', 'Questions'], ['/admin/hidden', 'Hidden'], ['/admin/catalog', 'Catalog'], ['/admin/people', 'People'], ['/admin/numbers', 'Numbers']] as const;

/** Tidies the screen only. The API checks every admin request itself. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (status === 'out') router.replace(`/sign-in?next=${encodeURIComponent(path + location.search)}`);
  }, [status, path, router]);
  if (status === 'in' && !user?.isAdmin) notFound();
  if (status !== 'in') return <div className="min-h-[70vh]"><h1 className="sr-only">Loading</h1></div>;
  return (
    <>
      <Tabs label="Admin" items={TABS.map(([href, label]) => ({ href, label, current: href === '/admin' ? path === href : path.startsWith(href) }))} />
      <div className="wrap min-h-[70vh] pt-7">{children}</div>
    </>
  );
}
