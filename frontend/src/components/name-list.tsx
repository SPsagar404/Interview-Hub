import Link from 'next/link';
import { plural } from '@/lib/format';

export function NameList({ items }: { items: { href: string; name: string; note?: string; count: number }[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
      {items.map((i) => (
        <li key={i.href}>
          <Link href={i.href} className="panel flex min-h-16 items-center justify-between gap-4 px-4 py-3 hover:border-control">
            <span><span className="block text-sm font-semibold">{i.name}</span>{i.note && <span className="text-xs text-muted-text">{i.note}</span>}</span>
            <span className="num flex-none text-xs text-subtle">{plural(i.count, 'question')}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
