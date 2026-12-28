'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LoadError } from '@/components/load-error';
import { QuestionList } from '@/components/question-items';
import { formatMonth, plural, ROUNDS } from '@/lib/format';
import type { MyDebrief } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const STATES: Record<string, [string, string]> = {
  pending: ['Waiting for review', 'text-info-text'], accepted: ['Published', 'text-good-text'], rejected: ['Not published', 'text-danger-text'],
};

export function Debriefs() {
  const sent = useSearchParams().has('sent');
  const { data, error, retry } = useLoad<MyDebrief[]>('/me/contributions');
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">My debriefs</h1>
        <Link href="/me/debriefs/new" className="btn bg-accent-dark text-white hover:bg-accent-text">Write a debrief</Link>
      </div>
      {sent && <p role="status" className="panel border-good p-4 text-good-text">Thank you. A moderator will read it, usually within two days.</p>}
      {error && <LoadError message={error} retry={retry} />}
      {data?.length === 0 && <div className="panel p-5"><p className="font-semibold">You have not sent a debrief yet.</p><p className="mt-1 text-subtle">After an interview, write down what they asked. Your name is never shown.</p></div>}
      {data?.map((d) => {
        const [label, tone] = STATES[d.state] ?? [d.state, 'text-subtle'];
        return (
          <section key={d.id} className="grid gap-3">
            <div>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2 className="text-[17px] font-semibold tracking-tight">{d.companyName}</h2>
                <span className={`font-medium ${tone}`}>{label}</span>
              </div>
              <p className="text-subtle">{d.roleTitle}, {ROUNDS[d.roundType].label.toLowerCase()}, <span className="num">{formatMonth(d.askedMonth)}</span></p>
              {d.rejectReason && <p className="mt-1">Reason: {d.rejectReason}</p>}
              {d.state === 'accepted' && d.published.length < d.questionCount && <p className="mt-1 text-subtle">{d.published.length} of {plural(d.questionCount, 'question')} published.</p>}
            </div>
            {d.published.length > 0 && <QuestionList questions={d.published} show="both" />}
          </section>
        );
      })}
    </div>
  );
}
