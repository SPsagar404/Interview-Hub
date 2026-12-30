import Link from 'next/link';
import { formatMonth, plural } from '@/lib/format';
import type { Coverage, SlugCount, StudyItem } from '@/lib/types';
import { QuestionBrowser } from './question-browser';
import { QuestionList } from './question-items';
import { StudyList } from './study-list';

function Months({ months }: { months: Coverage['months'] }) {
  const max = Math.max(1, ...months.map((m) => m.reports));
  const total = months.reduce((n, m) => n + m.reports, 0);
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold">Reports by month asked</h2>
      <div role="img" aria-label={`${plural(total, 'report')} over the last 18 months`} className="grid h-[84px] items-end gap-[3px] border-b border-control" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
        {months.map((m) => <div key={m.month} title={`${formatMonth(m.month)}: ${plural(m.reports, 'report')}`} className="rounded-t-[1px] bg-accent" style={{ height: `${(m.reports / max) * 100}%` }} />)}
      </div>
      <p className="num mt-1.5 flex justify-between text-[11px] text-muted-text">
        <span>{formatMonth(months[0]?.month ?? null)}</span><span>{formatMonth(months.at(-1)?.month ?? null)}</span>
      </p>
    </section>
  );
}

function Tally({ title, items, href }: { title: string; items: SlugCount[]; href: (slug: string) => string }) {
  if (items.length < 2) return null;
  const max = items[0]!.count;
  return (
    <section>
      <h2 className="mb-1 text-sm font-semibold">{title}</h2>
      <ul>
        {items.slice(0, 8).map((t) => {
          const row = (
            <>
              <span className={t.hasPage ? 'font-medium text-accent-dark group-hover:underline' : ''}>{t.name}</span>
              <span className="num">{t.count}</span>
              <span aria-hidden="true" className="col-span-2 h-1 bg-line"><span className="block h-full bg-accent" style={{ width: `${(t.count / max) * 100}%` }} /></span>
            </>
          );
          const grid = 'group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] content-center gap-x-3 gap-y-1';
          return <li key={t.slug}>{t.hasPage ? <Link href={href(t.slug)} className={grid}>{row}</Link> : <span className={grid}>{row}</span>}</li>;
        })}
      </ul>
    </section>
  );
}

/** Body shared by company, company + role, role and topic pages. */
export function CoverageView({ data, show, name, companySlug, study = [] }: {
  data: Coverage; show: 'company' | 'role' | 'both'; name: string; companySlug?: string; study?: StudyItem[];
}) {
  return (
    <div className="wrap grid items-start gap-8 pt-7 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        {study.length > 0 ? <StudyList items={study} /> : data.questions.length > 0
          ? <QuestionBrowser questions={data.questions} show={show} />
          : <p className="panel p-5 text-subtle">Every report here is old enough to be archived. They are listed below.</p>}
        {study.length === 0 && data.liveCount > data.questions.length && (
          <p className="mt-3"><Link href={`/search?q=${encodeURIComponent(name)}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">See all {data.liveCount} questions</Link></p>
        )}
        {data.archived.length > 0 && (
          <section className="mt-9">
            <h2 className="text-[17px] font-semibold tracking-tight">Older reports</h2>
            <p className="mt-0.5 mb-3 text-subtle">Asked long enough ago that the round may have changed.</p>
            <QuestionList questions={data.archived} show={show} />
          </section>
        )}
      </div>
      <aside className="grid gap-7 sm:max-lg:grid-cols-2">
        <Months months={data.months} />
        <Tally title="Topics" items={data.topics} href={(s) => `/topic/${s}`} />
        <Tally title="Roles" items={data.roles} href={(s) => (companySlug ? `/company/${companySlug}/${s}` : `/role/${s}`)} />
        <Tally title="Companies" items={data.companies} href={(s) => `/company/${s}`} />
      </aside>
    </div>
  );
}

export const coverageFacts = (d: Coverage) => [
  { label: 'live questions', value: String(d.liveCount) },
  { label: d.reportCount === 1 ? 'report' : 'reports', value: String(d.reportCount) },
  { label: 'last asked', value: formatMonth(d.lastAskedMonth) },
  d.archivedCount
    ? { label: 'archived by age', value: String(d.archivedCount) }
    : { label: d.rounds.length === 1 ? 'kind of round' : 'kinds of round', value: String(d.rounds.length) },
];
