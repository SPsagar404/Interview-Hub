import Link from 'next/link';
import type { Topic, TopicSummary } from '@/lib/types';
import { Answer } from './answer';
import { Tally } from './coverage-view';
import { QuestionList } from './question-items';
import { StudyList } from './study-list';

/** A topic with answers: other topics beside it, questions to open in the middle, companies and roles after them. */
export function StudyView({ topic, topics }: { topic: Topic; topics: TopicSummary[] }) {
  return (
    <div className="wrap grid items-start gap-x-8 gap-y-5 pt-5 lg:grid-cols-[200px_minmax(0,1fr)] lg:pt-7">
      <nav aria-label="Study topics" className="min-w-0 lg:sticky lg:top-5">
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
      <div className="min-w-0">
        <StudyList items={topic.study} answers={topic.study.map((s) => s.answer && <Answer key={s.question.id} source={s.answer} reviewed={s.answerReviewed} />)} />
        {topic.archived.length > 0 && (
          <section className="mt-9">
            <h2 className="text-[17px] font-semibold tracking-tight">Older reports</h2>
            <p className="mt-0.5 mb-3 text-subtle">Asked long enough ago that the round may have changed.</p>
            <QuestionList questions={topic.archived} show="both" />
          </section>
        )}
        <div className="mt-10 grid gap-8 sm:grid-cols-2">
          <Tally title={`Companies that ask about ${topic.name}`} items={topic.companies} href={(s) => `/company/${s}`} />
          <Tally title="Roles it comes up for" items={topic.roles} href={(s) => `/role/${s}`} />
        </div>
      </div>
    </div>
  );
}
