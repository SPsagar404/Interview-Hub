import { PracticeIndex } from '@/components/practice-index';
import { PageHead } from '@/components/ui';
import { pageMeta } from '@/lib/metadata';
import { getPractice, KINDS } from '@/lib/practice';

export const metadata = pageMeta('/practice', 'Practice: Java questions, programs and quizzes', 'Study material for Java interviews: questions with answers, programs with solutions, comparisons, a cheat sheet and a quiz.');

export default function PracticeHome() {
  const pages = getPractice();
  return (
    <>
      <PageHead title="Practice">
        <p className="mt-2 max-w-[64ch] text-[15px] text-subtle">Study material we wrote to help you prepare. For questions that candidates reported from real interviews, browse companies, roles and topics.</p>
      </PageHead>
      <div className="wrap grid gap-9 pt-7">
        {KINDS.map((kind) => {
          const list = pages.filter((p) => p.kind === kind);
          return list.length > 0 && <section key={kind}><h2 className="mb-3 text-[17px] font-semibold tracking-tight">{kind}</h2><PracticeIndex pages={list} /></section>;
        })}
      </div>
    </>
  );
}
