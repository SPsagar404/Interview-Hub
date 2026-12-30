'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdminHead, Pager, quiet, SearchBox, solid, STATUSES } from '@/components/admin-ui';
import { BadgeRow } from '@/components/badge-row';
import { LoadError } from '@/components/load-error';
import { plural } from '@/lib/format';
import type { ManagedPage } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export function Questions() {
  const [filter, setFilter] = useState({ q: '', status: '', page: 1 });
  const query = new URLSearchParams({ page: String(filter.page), ...(filter.q && { q: filter.q }), ...(filter.status && { status: filter.status }) });
  const { data, error, retry } = useLoad<ManagedPage>(`/admin/questions?${query}`);
  return (
    <>
      <AdminHead title="Questions" lead={data && `${plural(data.total, 'question')}, newest first.`} action={<Link href="/admin/questions/new" className={solid}>Add a question</Link>} />
      <SearchBox label="Search text, company or role" onSearch={(d) => setFilter({ q: String(d.get('q')).trim(), status: String(d.get('status')), page: 1 })}>
        <select name="status" aria-label="State" className="h-11 rounded-sm border border-control bg-surface px-2 text-base">
          <option value="">Any state</option>
          {Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </SearchBox>
      {error && <LoadError message={error} retry={retry} />}
      {data?.items.length === 0 && <p className="panel p-5 font-semibold">Nothing matches.</p>}
      {data && data.items.length > 0 && (
        <ul className="panel divide-y divide-line">
          {data.items.map((q) => (
            <li key={q.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
              <div className="min-w-0">
                <p className="text-xs text-muted-text"><span className="font-semibold text-ink">{q.company?.name ?? 'Company unknown'}</span>, {q.role?.name ?? 'Role unknown'}{q.status !== 'LIVE' && <>, <span className="font-medium text-warn-text">{STATUSES[q.status].toLowerCase()}</span></>}</p>
                <h2 className="mt-0.5 mb-2.5 max-w-[78ch] text-[15px] leading-[1.6] [overflow-wrap:anywhere]">{q.body}</h2>
                <BadgeRow question={q} />
              </div>
              {q.status !== 'REMOVED' && <Link href={`/admin/questions/edit?id=${q.id}`} aria-label={`Edit: ${q.body}`} className={`${quiet} flex-none self-start`}>Edit</Link>}
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={filter.page} pageSize={data.pageSize} total={data.total} onPage={(page) => { setFilter({ ...filter, page }); scrollTo(0, 0); }} />}
    </>
  );
}
