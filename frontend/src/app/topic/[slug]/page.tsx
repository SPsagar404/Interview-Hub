import { coverageFacts, CoverageView, FactLine } from '@/components/coverage-view';
import { StructuredData } from '@/components/structured-data';
import { PageHead } from '@/components/ui';
import { StudyView } from '@/components/study-view';
import { getTopic, getTopics, pathsMatching } from '@/lib/api';
import { formatMonth, plural } from '@/lib/format';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await pathsMatching(/^\/topic\/([^/]+)$/)).map(([slug]) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const d = await getTopic((await params).slug);
  return pageMeta(`/topic/${d.slug}`, `${d.name} interview questions${d.study.length ? ' and answers' : ''}`,
    `${plural(d.liveCount + d.archivedCount, `${d.name} interview question`)} from ${d.companies.length} companies. Last asked ${formatMonth(d.lastAskedMonth)}.`);
}

export default async function TopicPage({ params }: Props) {
  const d = await getTopic((await params).slug);
  const topics = d.study.length ? (await getTopics()).filter((t) => t.isStudy) : [];
  const title = `${d.name} interview questions${d.study.length ? ' and answers' : ''}`;
  return (
    <>
      <StructuredData type="CollectionPage" path={`/topic/${d.slug}`} name={title} crumbs={[{ href: '/topics', label: 'Topics' }]} />
      <PageHead crumbs={[{ href: '/topics', label: 'Topics' }]} title={title}>
        {/* The page lists each question once, however many companies asked it. */}
        <FactLine items={d.study.length ? [{ value: String(d.study.length), label: 'questions' }, ...coverageFacts(d).slice(1)] : coverageFacts(d)} />
      </PageHead>
      {d.study.length ? <StudyView topic={d} topics={topics} /> : <CoverageView data={{ ...d, topics: [] }} show="both" name={d.name} />}
    </>
  );
}
