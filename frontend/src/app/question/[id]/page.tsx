import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { Answer } from '@/components/answer';
import { BadgeRow } from '@/components/badge-row';
import { HideQuestion } from '@/components/hide-question';
import { NotePrompt } from '@/components/note-prompt';
import { QuestionList } from '@/components/question-items';
import { SaveButton } from '@/components/save-button';
import { StructuredData } from '@/components/structured-data';
import { PageHead, SectionHead } from '@/components/ui';
import { getCompanyQuestions, getQuestion } from '@/lib/api';
import { AI_POLICIES, formatMonth, ROUNDS, TIERS } from '@/lib/format';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
type Props = { params: Promise<{ id: string }> };

/** Rendered on first visit, then kept: there will be far more questions than a build should render. */
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: Props) {
  const q = await getQuestion((await params).id);
  const short = q.body.length > 70 ? `${q.body.slice(0, 67).trimEnd()}...` : q.body;
  return pageMeta(`/question/${q.id}`, q.company ? `${q.company.name}: ${short}` : short,
    `${ROUNDS[q.roundType].label} question${q.company ? ` at ${q.company.name}` : ''}, asked ${formatMonth(q.askedMonth)}. ${TIERS[q.verificationTier]}. ${q.body}`.slice(0, 200));
}

const TIER_MEANING = {
  VERIFIED: 'A moderator saw proof of this interview.',
  REPORTED: 'A candidate or public post reported it. Nobody has checked proof.',
  UNCONFIRMED: 'A single report with little detail. Treat it as a hint.',
};

export default async function QuestionPage({ params }: Props) {
  const { id } = await params;
  const q = await getQuestion(id);
  // A merged question answers with the one that replaced it.
  if (q.id !== id) permanentRedirect(`/question/${q.id}`);
  const { company, roles, category } = q;
  const more = company ? (await getCompanyQuestions(company.slug)).items.filter((m) => m.id !== q.id).slice(0, 4) : [];
  const crumbs = company?.hasPage ? [{ href: '/companies', label: 'Companies' }, { href: `/company/${company.slug}`, label: company.name }] : [{ href: '/search', label: 'Questions' }];
  const details = [
    { label: 'Company', name: company?.name, href: company?.hasPage && `/company/${company.slug}` },
    { label: 'Topic', name: category?.name, href: category?.hasPage && `/topic/${category.slug}` },
    { label: 'Asked', name: `${q.askedMonthPrecision === 'approx' && q.askedMonth ? 'About ' : ''}${formatMonth(q.askedMonth)}` },
    { label: 'AI policy', name: AI_POLICIES[q.aiPolicy].replace('AI policy unknown', 'Unknown') },
    { label: 'Last reported', name: q.lastReportedAt ? new Date(q.lastReportedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : undefined },
  ];
  return (
    <>
      <StructuredData type="WebPage" path={`/question/${q.id}`} name={q.body} crumbs={crumbs} modified={q.lastReportedAt} />
      <PageHead crumbs={crumbs} title={q.body} action={<SaveButton id={q.id} className="-ml-3 sm:-mt-1 sm:ml-0" />} size="text-xl sm:text-2xl !max-w-[62ch] !leading-[1.45] !tracking-tight">
        <BadgeRow question={q} className="mt-4" />
      </PageHead>
      <div className="wrap grid items-start gap-8 pt-7 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid min-w-0 gap-9">
          {q.answer && (
            <section className="panel min-w-0 p-4 sm:p-6">
              <h2 className="mb-3 text-[17px] font-semibold tracking-tight">Answer</h2>
              <Answer source={q.answer} reviewed={q.answerReviewed} />
            </section>
          )}
          {(q.approachNote || !q.answer) && <section>
            <h2 className="mb-2 text-[17px] font-semibold tracking-tight">Approach</h2>
            {q.approachNote
              ? <><p className="max-w-[72ch] text-[15px] leading-[1.7]">{q.approachNote}</p><NotePrompt id={q.id} /></>
              : <p className="text-subtle">No approach note for this question yet.</p>}
          </section>}
          {category?.hasPage && <p><Link href={`/topic/${category.slug}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">More {category.name} questions</Link></p>}
          {more.length > 0 && company && (
            <section>
              <SectionHead title={`Also asked at ${company.name}`} href={company.hasPage ? `/company/${company.slug}` : undefined} link={`All ${company.name} questions`} />
              <QuestionList questions={more} show="role" />
            </section>
          )}
        </div>
        <aside className="grid gap-7">
          <dl className="divide-y divide-line border-y border-line">
            <div className="flex min-h-11 items-start justify-between gap-4">
              <dt className="py-3 text-muted-text">{roles.length > 1 ? 'Roles' : 'Role'}</dt>
              <dd className="text-right font-medium">
                {roles.length === 0 && <span className="inline-flex min-h-11 items-center">Unknown</span>}
                {roles.map((r) => (r.hasPage
                  ? <Link key={r.slug} href={`/role/${r.slug}`} className="flex min-h-11 items-center justify-end text-accent-dark hover:underline">{r.name}</Link>
                  : <span key={r.slug} className="flex min-h-11 items-center justify-end">{r.name}</span>))}
              </dd>
            </div>
            {details.map((d) => (
              <div key={d.label} className="flex min-h-11 items-center justify-between gap-4">
                <dt className="text-muted-text">{d.label}</dt>
                <dd className="text-right font-medium">
                  {d.href ? <Link href={d.href} className="inline-flex min-h-11 items-center text-accent-dark hover:underline">{d.name}</Link> : (d.name ?? 'Unknown')}
                </dd>
              </div>
            ))}
          </dl>
          <section>
            <h2 className="text-sm font-semibold">{TIERS[q.verificationTier]}</h2>
            <p className="mt-1 text-subtle">{TIER_MEANING[q.verificationTier]}</p>
            <Link href="/how-we-verify" className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">How we verify</Link>
          </section>
          <HideQuestion id={q.id} />
        </aside>
      </div>
    </>
  );
}
