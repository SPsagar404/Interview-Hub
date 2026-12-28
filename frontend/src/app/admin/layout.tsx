'use client';

import { notFound, usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useAuth } from '@/components/auth-provider';

/** Tidies the screen only. The API checks every admin request itself. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (status === 'out') router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [status, path, router]);
  if (status === 'in' && !user?.isAdmin) notFound();
  return <div className="wrap min-h-[70vh] pt-7">{status === 'in' ? children : <h1 className="sr-only">Loading</h1>}</div>;
}
