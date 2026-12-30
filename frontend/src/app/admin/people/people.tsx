'use client';

import { useState } from 'react';
import { AdminHead, type Note, Pager, problem, quiet, SearchBox, Status } from '@/components/admin-ui';
import { useAuth } from '@/components/auth-provider';
import { LoadError } from '@/components/load-error';
import { api } from '@/lib/client-api';
import { plural } from '@/lib/format';
import type { PeoplePage } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export function People() {
  const { user } = useAuth();
  const [filter, setFilter] = useState({ q: '', page: 1 });
  const { data, error, setData, retry } = useLoad<PeoplePage>(`/admin/people?${new URLSearchParams({ page: String(filter.page), ...(filter.q && { q: filter.q }) })}`);
  const [note, setNote] = useState<Note | null>(null);
  const block = async (id: string, handle: string, blocked: boolean) => {
    try {
      await api(`/admin/people/${encodeURIComponent(id)}`, 'PATCH', { blocked });
      setData((old) => ({ ...old, items: old.items.map((p) => (p.id === id ? { ...p, blocked } : p)) }));
      setNote({ text: blocked ? `${handle} can no longer send debriefs.` : `${handle} can send debriefs again.` });
    } catch (e) {
      setNote({ text: problem(e), bad: true });
    }
  };
  return (
    <>
      <AdminHead title="People" lead={data && `${plural(data.total, 'account')}, newest first. What someone sent is never shown here.`} />
      <SearchBox label="Search email or handle" onSearch={(d) => setFilter({ q: String(d.get('q')).trim(), page: 1 })} />
      <Status note={note} />
      {error && <LoadError message={error} retry={retry} />}
      {data?.items.length === 0 && <p className="panel p-5 font-semibold">Nobody matches.</p>}
      {data && data.items.length > 0 && (
        <ul className="panel divide-y divide-line">
          {data.items.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold">{p.handle}</h2>
                <p className="text-subtle [overflow-wrap:anywhere]">{p.email}</p>
                <p className="text-xs text-muted-text">Joined {new Date(p.joinedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{p.isAdmin && ', admin'}{!p.emailVerified && ', email not confirmed'}{p.blocked && <>, <span className="font-medium text-danger-text">blocked from debriefs</span></>}</p>
              </div>
              {p.handle !== user?.handle && <button type="button" aria-label={`${p.blocked ? 'Unblock' : 'Block'} ${p.handle}`} onClick={() => block(p.id, p.handle, !p.blocked)} className={quiet}>{p.blocked ? 'Unblock' : 'Block debriefs'}</button>}
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={filter.page} pageSize={data.pageSize} total={data.total} onPage={(page) => setFilter({ ...filter, page })} />}
    </>
  );
}
