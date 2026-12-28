'use client';

import Link from 'next/link';

export interface Tab { href: string; label: string; current: boolean }

export function Tabs({ label, items }: { label: string; items: Tab[] }) {
  return (
    <nav aria-label={label} className="border-b border-line bg-surface">
      <ul className="wrap flex gap-5 overflow-x-auto">
        {items.map((t) => (
          <li key={t.href}>
            <Link href={t.href} aria-current={t.current ? 'page' : undefined} className="flex min-h-12 items-center whitespace-nowrap font-medium text-subtle hover:text-accent-dark focus-visible:-outline-offset-2 aria-[current]:text-accent-dark aria-[current]:shadow-[inset_0_-2px_currentColor]">{t.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
