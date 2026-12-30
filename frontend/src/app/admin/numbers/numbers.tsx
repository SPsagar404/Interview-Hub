'use client';

import { useState } from 'react';
import { AdminHead, type Note, problem, quiet, Status } from '@/components/admin-ui';
import { LoadError } from '@/components/load-error';
import { Facts } from '@/components/ui';
import { api } from '@/lib/client-api';
import { plural } from '@/lib/format';
import type { Analytics } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const h2 = 'text-[17px] font-semibold tracking-tight';
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function Numbers() {
  const { data: d, error, retry } = useLoad<Analytics>('/admin/analytics');
  const [note, setNote] = useState<Note | null>(null);
  const openDocs = async () => {
    try {
      await api('/admin/docs-session', 'POST', {});
      location.assign(`${process.env.NEXT_PUBLIC_API_URL}/docs`);
    } catch (e) {
      setNote({ text: problem(e), bad: true });
    }
  };
  const facts = (items: [string, number | string][]) => <Facts items={items.map(([label, value]) => ({ label, value: String(value) }))} />;
  return (
    <>
      <AdminHead title="Numbers" action={<button type="button" onClick={openDocs} className={quiet}>API documentation</button>} />
      <Status note={note} />
      {error && <LoadError message={error} retry={retry} />}
      {d && (
        <div className="grid gap-9">
          <section><h2 className={h2}>Questions</h2>{facts([['live', d.live], ['archived', d.archived], ['verified', d.verified], ['hidden', d.hidden]])}</section>
          <section><h2 className={h2}>Debriefs</h2>{facts([['waiting', d.waiting], ['overdue', d.overdue], ['published in 30 days', d.accepted30], ['rejected in 30 days', d.rejected30]])}
            <p className="text-subtle">{d.medianHours === null ? 'No decisions in the last 30 days.' : `A decision typically takes ${d.medianHours < 1 ? 'less than an hour' : plural(d.medianHours, 'hour')}.`}</p></section>
          <section><h2 className={h2}>People</h2>{facts([['accounts', d.accounts], ['new in 30 days', d.newAccounts30], ['tracked interviews', d.trackedInterviews], ['saved questions', d.saves]])}</section>
          <div className="grid items-start gap-9 lg:grid-cols-2">
            <section>
              <h2 className={h2}>Debriefs by week</h2>
              <table className="mt-3 w-full"><thead><tr className="border-b border-line text-left text-muted-text"><th scope="col" className="py-2 font-medium">Week starting</th><th scope="col" className="py-2 text-right font-medium">Sent</th></tr></thead>
                <tbody>{[...d.weeks].reverse().map((w) => <tr key={w.from} className="border-b border-line"><td className="py-2">{day(w.from)}</td><td className="num py-2 text-right">{w.debriefs}</td></tr>)}</tbody></table>
            </section>
            <section>
              <h2 className={h2}>Nearly a page</h2>
              <p className="mt-1 text-subtle">These companies need one or two more questions. A page needs {d.companyMinimum}.</p>
              {d.nearly.length === 0 ? <p className="mt-3">None right now.</p> : <ul className="mt-3 divide-y divide-line border-y border-line">{d.nearly.map((c) => <li key={c.name} className="flex justify-between py-2"><span>{c.name}</span><span className="num">{plural(c.questions, 'question')}</span></li>)}</ul>}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
