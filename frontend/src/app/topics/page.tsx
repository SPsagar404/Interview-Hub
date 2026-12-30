import { NameList } from '@/components/name-list';
import { PageHead } from '@/components/ui';
import { getTopics } from '@/lib/api';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
export const metadata = pageMeta('/topics', 'Topics', 'Reported technical interview questions grouped by topic, across companies and roles.');

export default async function Topics() {
  const topics = await getTopics();
  const answered = topics.filter((t) => t.isStudy);
  const list = (items: typeof topics) => <NameList items={items.map((t) => ({ href: `/topic/${t.slug}`, name: t.name, count: t.questionCount, note: t.isStudy ? `${t.answered} full answers` : undefined }))} />;
  return (
    <>
      <PageHead title="Topics"><p className="mt-2 max-w-[62ch] text-[15px] text-subtle">One subject, across every company that asked about it.</p></PageHead>
      <div className="wrap grid gap-9 pt-7">
        {answered.length > 0 && <section><h2 className="mb-3 text-[17px] font-semibold tracking-tight">With full answers and code</h2>{list(answered)}</section>}
        <section>{answered.length > 0 && <h2 className="mb-3 text-[17px] font-semibold tracking-tight">More topics</h2>}{list(topics.filter((t) => !t.isStudy))}</section>
      </div>
    </>
  );
}
