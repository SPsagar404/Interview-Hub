import Link from 'next/link';
import { CompanyGrid } from '@/components/company-grid';
import { QuestionCard } from '@/components/question-items';
import { RoundGrid } from '@/components/round-grid';
import { StudyIndex } from '@/components/study-index';
import { PracticeIndex } from '@/components/practice-index';
import { SearchForm } from '@/components/search-form';
import { Facts, NothingYet, SectionHead } from '@/components/ui';
import { getCompanies, getStats, getStudyTopics, getTrending } from '@/lib/api';
import { pageMeta } from '@/lib/metadata';
import { getPractice, practiceTopics } from '@/lib/practice';
import type { RoundType } from '@/lib/types';

export const revalidate = 3600;
export const metadata = {
  ...pageMeta('/', 'Interview Hub: what they actually asked, and when', 'Technical interview questions reported by the people who sat them, by company, role and round, with the month each was asked.'),
  title: { absolute: 'Interview Hub: what they actually asked, and when' },
};

// Take-home and pair programming lead: that coverage is what sets the archive apart.
const FEATURED: RoundType[] = ['TAKE_HOME', 'PAIR_PROGRAMMING', 'AI_AUGMENTED', 'SYSTEM_DESIGN', 'ALGORITHM_SCREEN', 'BEHAVIOURAL'];

export default async function Home() {
  const [stats, trending, companies, topics] = await Promise.all([getStats(), getTrending(), getCompanies(), getStudyTopics()]);
  const practice = getPractice();
  const firstOfEach = practiceTopics(practice).map((t) => practice.find((p) => p.topic === t)!);
  return (
    <>
      <div className="border-b border-line bg-surface">
        <div className="wrap pt-7 sm:pt-10">
          <h1 className="text-[27px] font-semibold leading-[1.18] tracking-[-0.022em] text-balance sm:text-[34px]">What they actually asked, and when</h1>
          <p className="mt-2 max-w-[62ch] text-sm text-subtle sm:text-[15px]">Technical interview questions reported by the people who sat them, by company, role and round.</p>
          <SearchForm />
          {trending.companies.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-[18px] text-muted-text">
              <span id="trending">Trending</span>
              <ul aria-labelledby="trending" className="flex flex-wrap gap-x-[18px]">
                {trending.companies.map((c) => (
                  <li key={c.slug}><Link href={`/company/${c.slug}`} className="inline-flex min-h-11 items-center font-medium text-accent-dark hover:underline">{c.name}</Link></li>
                ))}
              </ul>
            </div>
          )}
          {stats.questions > 0 ? <Facts items={[
            { label: 'questions', value: String(stats.questions) },
            { label: 'companies', value: String(stats.companies) },
            { label: 'reported this week', value: String(stats.reportedThisWeek) },
            { label: 'reports written by AI', value: '0' },
          ]} /> : <div className="h-8" />}
        </div>
      </div>
      <div className="wrap grid gap-9 pt-9">
        {topics.length > 0 && (
          <section>
            <SectionHead title="Interview questions with answers and code" href="/topics" link="All topics" />
            <StudyIndex topics={topics} limit={4} />
          </section>
        )}
        <section>
          <SectionHead title="Practise with answers and code" href="/practice" link="All practice" />
          <PracticeIndex pages={firstOfEach} limit={5} />
        </section>
        {stats.questions === 0 && <NothingYet what="Questions show up here as people report their interviews." />}
        {trending.questions.length > 0 && <section>
          <SectionHead title={stats.reportedThisWeek >= 3 ? 'Reported this week' : 'Latest reports'} href="/search" link="See all questions" />
          <div className="grid gap-4 lg:grid-cols-3">{trending.questions.slice(0, 3).map((q) => <QuestionCard key={q.id} question={q} />)}</div>
        </section>}
        {stats.questions > 0 && <section>
          <SectionHead title="Browse by round" href="/rounds" link="All rounds" />
          <RoundGrid rounds={FEATURED} counts={stats.rounds} />
        </section>}
        {companies.length > 0 && <section>
          <SectionHead title="Companies with live coverage" href="/companies" link="All companies" />
          <CompanyGrid companies={companies.slice(0, 12)} />
        </section>}
      </div>
    </>
  );
}
