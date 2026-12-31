import Link from 'next/link';
import { formatMonth, monthsBefore, plural } from '@/lib/format';
import type { CompanySummary } from '@/lib/types';
import { Monogram } from './ui';

export function CompanyGrid({ companies }: { companies: CompanySummary[] }) {
  const recent = monthsBefore(new Date(), 1);
  return (
    <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
      {companies.map((c) => (
        <li key={c.slug}>
          <Link href={`/company/${c.slug}`} className="panel flex h-full flex-col gap-3 p-3 hover:border-control sm:p-4">
            <span className="flex items-center gap-2.5 sm:gap-3">
              <Monogram name={c.name} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{c.name}</span>
                <span className="num text-xs text-muted-text">{plural(c.questionCount, 'question')}</span>
              </span>
            </span>
            <span className="mt-auto flex items-center gap-2 border-t border-line pt-2.5 text-xs text-subtle">
              <span aria-hidden="true" className={`size-[7px] flex-none rounded-full border-[1.5px] ${c.lastAskedMonth && c.lastAskedMonth >= recent ? 'border-good bg-good' : 'border-control'}`} />
              Last asked {formatMonth(c.lastAskedMonth)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
