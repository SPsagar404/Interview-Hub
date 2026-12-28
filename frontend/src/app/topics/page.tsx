import { NameList } from '@/components/name-list';
import { PageHead } from '@/components/ui';
import { getTopics } from '@/lib/api';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
export const metadata = pageMeta('/topics', 'Topics', 'Reported technical interview questions grouped by topic, across companies and roles.');

export default async function Topics() {
  const topics = await getTopics();
  return (
    <>
      <PageHead title="Topics"><p className="mt-2 max-w-[62ch] text-[15px] text-subtle">One subject, across every company that asked about it.</p></PageHead>
      <div className="wrap pt-7"><NameList items={topics.map((t) => ({ href: `/topic/${t.slug}`, name: t.name, count: t.questionCount }))} /></div>
    </>
  );
}
