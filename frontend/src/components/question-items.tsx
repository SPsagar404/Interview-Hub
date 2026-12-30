import Link from 'next/link';
import { roleNames } from '@/lib/format';
import type { Question } from '@/lib/types';
import { BadgeRow } from './badge-row';
import { SaveButton } from './save-button';
import { Monogram } from './ui';

export function QuestionCard({ question: q }: { question: Question }) {
  return (
    <article className="panel flex flex-col hover:border-control">
      <div className="flex items-center gap-3 px-[18px] pt-4">
        <Monogram name={q.company?.name ?? '?'} />
        <p>
          <span className="block text-sm font-semibold leading-snug">{q.company?.name ?? 'Company unknown'}</span>
          <span className="text-xs text-muted-text">{roleNames(q.roles)}</span>
        </p>
        <SaveButton id={q.id} className="-mr-3 ml-auto" />
      </div>
      <h3 className="flex-1 px-[18px] pt-3.5 pb-[18px] text-[15px] leading-[1.6] text-pretty">
        <Link href={`/question/${q.id}`} className="hover:text-accent-dark">{q.body}</Link>
      </h3>
      <BadgeRow question={q} className="border-t border-line px-[18px] py-3.5" />
    </article>
  );
}

export function QuestionList({ questions, show }: { questions: Question[]; show: 'company' | 'role' | 'both' }) {
  return (
    <ul className="panel divide-y divide-line">
      {questions.map((q) => {
        const company = q.company?.name ?? 'Company unknown';
        const role = roleNames(q.roles);
        return (
          <li key={q.id} className="relative p-4 sm:px-5 sm:py-[18px]">
            <SaveButton id={q.id} className="absolute top-1.5 right-1.5" />
            <p className="pr-10 text-xs text-muted-text">
              {show !== 'role' && <span className="font-semibold text-ink">{company}</span>}
              {show === 'both' && ', '}
              {show !== 'company' && role}
            </p>
            <h3 className="mt-0.5 mb-2.5 max-w-[78ch] pr-8 text-[15px] leading-[1.6] text-pretty">
              <Link href={`/question/${q.id}`} className="hover:text-accent-dark">{q.body}</Link>
            </h3>
            <BadgeRow question={q} />
          </li>
        );
      })}
    </ul>
  );
}
