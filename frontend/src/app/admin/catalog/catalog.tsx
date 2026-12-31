'use client';

import { type FormEvent, useState } from 'react';
import { AdminHead, type Note, problem, quiet, solid, Status } from '@/components/admin-ui';
import { Field, FormError } from '@/components/form';
import { LoadError } from '@/components/load-error';
import { api } from '@/lib/client-api';
import { plural } from '@/lib/format';
import type { Entry } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const KINDS = {
  companies: { label: 'Companies', one: 'company', group: 'Sector', aliases: 'Other names' },
  roles: { label: 'Roles', one: 'role', group: 'Family', aliases: 'Other job titles' },
  topics: { label: 'Topics', one: 'topic', group: null, aliases: null },
} as const;
type Kind = keyof typeof KINDS;

function EntryForm({ kind, entry, onSaved, onCancel }: { kind: Kind; entry?: Entry; onSaved: (text: string) => void; onCancel?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { one, group, aliases } = KINDS[kind];
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const name = String(f.get('name')).trim();
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/catalog/${kind}${entry ? `/${encodeURIComponent(entry.id)}` : ''}`, entry ? 'PATCH' : 'POST', {
        name, ...(group && { group: f.get('group') }), ...(aliases && { aliases: String(f.get('aliases')).split(',') }),
      });
      form.reset();
      onSaved(entry ? `Saved ${name}.` : `Added ${name}.`);
    } catch (err) {
      setError(problem(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <FormError>{error}</FormError>
      <Field label="Name" name="name" defaultValue={entry?.name} maxLength={100} required note={entry && 'Its web address stays the same.'} />
      {group && <Field label={group} name="group" defaultValue={entry?.group ?? ''} maxLength={60} />}
      {aliases && <Field label={aliases} name="aliases" defaultValue={entry?.aliases.join(', ')} note="Separate them with commas." />}
      <div className="flex gap-2">
        <button disabled={busy} className={solid}>{entry ? 'Save' : `Add ${one}`}</button>
        {onCancel && <button type="button" onClick={onCancel} className={quiet}>Cancel</button>}
      </div>
    </form>
  );
}

function List({ kind }: { kind: Kind }) {
  const { data, error, retry } = useLoad<Entry[]>(`/admin/catalog/${kind}`);
  const [editing, setEditing] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [filter, setFilter] = useState('');
  const { one } = KINDS[kind];
  const done = (text: string) => { setNote({ text }); setEditing(null); void retry(); };
  const remove = async (entry: Entry) => {
    try {
      await api(`/admin/catalog/${kind}/${encodeURIComponent(entry.id)}`, 'DELETE');
      done(`Deleted ${entry.name}.`);
    } catch (e) {
      setNote({ text: problem(e), bad: true });
    }
  };
  const shown = data?.filter((e) => [e.name, ...e.aliases].some((n) => n.toLowerCase().includes(filter.toLowerCase())));
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 max-lg:order-last">
        <Status note={note} />
        {error && <LoadError message={error} retry={retry} />}
        <input type="search" aria-label="Filter by name" placeholder="Filter by name" value={filter} onChange={(e) => setFilter(e.target.value)} className="mb-3 h-11 w-full rounded-sm border border-control bg-surface px-3 text-base" />
        {shown && shown.length === 0 && <p className="panel p-5 font-semibold">Nothing here.</p>}
        {shown && shown.length > 0 && (
          <ul className="panel divide-y divide-line">
            {shown.map((e) => (
              <li key={e.id} className="p-4 sm:px-5">
                {editing === e.id ? <EntryForm kind={kind} entry={e} onSaved={done} onCancel={() => setEditing(null)} /> : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-semibold">{e.name}</h2>
                      <p className="text-subtle">{e.group && `${e.group}, `}<span className="num">{plural(e.questions, 'question')}</span></p>
                      {e.aliases.length > 0 && <p className="text-xs text-muted-text">Also: {e.aliases.join(', ')}</p>}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" aria-label={`Edit ${e.name}`} onClick={() => setEditing(e.id)} className={quiet}>Edit</button>
                      {e.questions === 0 && <button type="button" aria-label={`Delete ${e.name}`} onClick={() => remove(e)} className={`${quiet} text-danger-text`}>Delete</button>}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <section className="panel p-4 sm:p-5"><h2 className="mb-3 text-[17px] font-semibold tracking-tight">Add a {one}</h2><EntryForm kind={kind} onSaved={done} /></section>
    </div>
  );
}

export function Catalog() {
  const [kind, setKind] = useState<Kind>('companies');
  return (
    <>
      <AdminHead title="Companies, roles and topics" lead="Only unused ones can be deleted." />
      <div role="group" aria-label="Kind" className="mb-5 flex flex-wrap gap-2">
        {(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)} className={`${quiet} aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white`}>{KINDS[k].label}</button>)}
      </div>
      <List key={kind} kind={kind} />
    </>
  );
}
