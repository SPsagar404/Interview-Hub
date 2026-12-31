import { PracticeIndex } from '@/components/practice-index';
import { PageHead } from '@/components/ui';
import { pageMeta } from '@/lib/metadata';
import { getPractice, practiceTopics } from '@/lib/practice';

export const metadata = pageMeta('/practice', 'Practice: interview questions with answers and code', 'Study material for Java, Spring Boot, SQL, React, Python, Node.js, system design, AI, data engineering and testing interviews: questions with answers and code, programs, comparisons and a quiz.');

const anchor = (topic: string) => topic.toLowerCase().replace(/ /g, '-');

export default function PracticeHome() {
  const pages = getPractice();
  const topics = practiceTopics(pages);
  return (
    <>
      <PageHead title="Practice">
        <p className="mt-2 max-w-[64ch] text-[15px] text-subtle">Study material we wrote to help you prepare. For questions that candidates reported from real interviews, browse companies, roles and topics.</p>
      </PageHead>
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-9 pt-7">
        <nav aria-label="Practice topics">
          <ul className="flex flex-wrap gap-1.5">
            {topics.map((t) => <li key={t}><a href={`#${anchor(t)}`} className="flex min-h-11 items-center rounded-sm border border-line bg-surface px-3.5 text-sm font-medium hover:border-control">{t}</a></li>)}
          </ul>
        </nav>
        {topics.map((t) => (
          <section key={t} id={anchor(t)} className="scroll-mt-4"><h2 className="mb-3 text-xl font-semibold tracking-tight">{t}</h2><PracticeIndex pages={pages.filter((p) => p.topic === t)} /></section>
        ))}
      </div>
    </>
  );
}
