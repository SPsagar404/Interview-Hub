'use client';

import { useState } from 'react';
import { ROUND_ORDER, ROUNDS } from '@/lib/format';
import type { Question, RoundType } from '@/lib/types';
import { QuestionList } from './question-items';

/** Every question is in the server-rendered HTML. The filter only hides some of them afterwards. */
export function QuestionBrowser({ questions, show }: { questions: Question[]; show: 'company' | 'role' | 'both' }) {
  const [round, setRound] = useState<RoundType | null>(null);
  const count = (r: RoundType) => questions.filter((q) => q.roundType === r).length;
  const options = [null, ...ROUND_ORDER.filter(count).sort((a, b) => count(b) - count(a))];
  const shown = round ? questions.filter((q) => q.roundType === round) : questions;
  return (
    <>
      <div role="group" aria-label="Filter by round" className="-mx-4 mb-2 flex gap-1.5 overflow-x-auto px-4 pb-1.5 sm:mx-0 sm:flex-wrap sm:px-0">
        {options.map((r) => (
          <button
            key={r ?? 'all'} type="button" aria-pressed={round === r} onClick={() => setRound(r)}
            className="min-h-11 flex-none whitespace-nowrap rounded-sm border border-line bg-surface px-3 font-medium text-subtle hover:border-control aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            {r ? ROUNDS[r].label : 'All rounds'} <span className="num ml-0.5 text-xs">{r ? count(r) : questions.length}</span>
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">{shown.length} questions shown</p>
      <QuestionList questions={shown} show={show} />
    </>
  );
}
