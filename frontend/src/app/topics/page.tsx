import { StudyIndex } from '@/components/study-index';
import { NameList } from '@/components/name-list';
import { NothingYet, PageHead } from '@/components/ui';
import { getStudyTopics, getTopics } from '@/lib/api';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
export const metadata = pageMeta('/topics', 'Topics', 'Reported technical interview questions grouped by topic, across companies and roles.');

export default async function Topics() {
  const [topics, answered] = await Promise.all([getTopics(), getStudyTopics()]);
  return (
    <>
      <PageHead title="Topics"><p className="mt-2 max-w-[62ch] text-[15px] text-subtle">One subject, across every company that asked about it.</p></PageHead>
      <div className="wrap grid gap-9 pt-7">
        {answered.length > 0 && <section><h2 className="mb-3 text-[17px] font-semibold tracking-tight">With full answers and code</h2><StudyIndex topics={answered} /></section>}
        {topics.length === 0 && <NothingYet what="A topic gets its page once it has fifteen reported questions." />}
        {topics.length > answered.length && <section>{answered.length > 0 && <h2 className="mb-3 text-[17px] font-semibold tracking-tight">More topics</h2>}<NameList items={topics.filter((t) => !t.isStudy).map((t) => ({ href: `/topic/${t.slug}`, name: t.name, count: t.questionCount }))} /></section>}
      </div>
    </>
  );
}
