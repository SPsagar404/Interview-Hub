import Link from 'next/link';
import type { Topic, TopicSummary } from '@/lib/types';
import { Answer } from './answer';
import { Tally } from './coverage-view';
import { QuestionList } from './question-items';
import { Contents, StudyList } from './study-list';

/** A topic with answers, to read like an article: topics and contents beside it, companies and roles after it. */
export function StudyView({ topic, topics }: { topic: Topic; topics: TopicSummary[] }) {
  const next = topics[topics.findIndex((t) => t.slug === topic.slug) + 1];
  return (
    <div className="wrap grid items-start gap-x-8 gap-y-5 pt-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:pt-7">
      <div className="grid min-w-0 gap-4 lg:sticky lg:top-0 lg:-mt-5 lg:max-h-screen lg:gap-6 lg:overflow-y-auto lg:py-5">
      <nav aria-label="Study topics" className="min-w-0">
        <h2 className="mb-1.5 hidden text-sm font-semibold lg:block">Study topics</h2>
        <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5 lg:mx-0 lg:grid lg:gap-0.5 lg:overflow-visible lg:p-0">
          {topics.map((t) => (
            <li key={t.slug} className="flex-none">
              <Link href={`/topic/${t.slug}`} aria-current={t.slug === topic.slug ? 'page' : undefined}
                className="flex min-h-11 items-center justify-between gap-3 whitespace-nowrap rounded-sm border border-line bg-surface px-3 text-sm font-medium hover:border-control aria-[current]:border-accent-dark aria-[current]:bg-accent-dark aria-[current]:text-white lg:border-transparent lg:bg-transparent">
                {t.name}<span className="num text-xs">{t.answered}</span>
              </Link>
            </li>
          ))}
          <li className="flex-none"><Link href="/topics" className="flex min-h-11 items-center whitespace-nowrap px-3 font-medium text-accent-dark hover:underline">All topics</Link></li>
        </ul>
      </nav>
      <nav aria-label="Questions on this page" className="min-w-0">
        <details className="panel px-4 lg:hidden">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Jump to a question</summary>
          <div className="pb-2"><Contents items={topic.study} /></div>
        </details>
        <div className="hidden lg:block"><h2 className="mb-1 text-sm font-semibold">On this page</h2><Contents items={topic.study} /></div>
      </nav>
      </div>
      <div className="min-w-0">
        <StudyList items={topic.study} answers={topic.study.map((s) => s.answer && <Answer key={s.question.id} source={s.answer} reviewed={s.answerReviewed} />)} />
        {topic.archived.length > 0 && (
          <section className="mt-9">
            <h2 className="text-[17px] font-semibold tracking-tight">Older reports</h2>
            <p className="mt-0.5 mb-3 text-subtle">Asked long enough ago that the round may have changed.</p>
            <QuestionList questions={topic.archived} show="both" />
          </section>
        )}
        {next && <p className="mt-6"><Link href={`/topic/${next.slug}`} className="btn border border-control bg-surface hover:border-ink">Next topic: {next.name}</Link></p>}
        <div className="mt-10 grid gap-8 sm:grid-cols-2">
          <Tally title={`Companies that ask about ${topic.name}`} items={topic.companies} href={(s) => `/company/${s}`} />
          <Tally title="Roles it comes up for" items={topic.roles} href={(s) => `/role/${s}`} />
        </div>
      </div>
    </div>
  );
}
