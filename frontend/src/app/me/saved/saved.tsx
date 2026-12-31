'use client';

import Link from 'next/link';
import { useAuth } from '@/components/auth-provider';
import { LoadError } from '@/components/load-error';
import { QuestionList } from '@/components/question-items';
import type { Question } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export function Saved() {
  const { savedIds } = useAuth();
  const { data, error, retry } = useLoad<Question[]>('/saved');
  const questions = data?.filter((q) => savedIds.has(q.id));
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Saved questions</h1>
      {error && <LoadError message={error} retry={retry} />}
      {questions?.length === 0 && (
        <div className="panel p-5">
          <p className="font-semibold">Nothing saved yet.</p>
          <p className="mt-1 text-subtle">Use the bookmark on any question to keep it here. <Link href="/companies" className="font-medium text-accent-dark underline">Browse companies</Link></p>
        </div>
      )}
      {questions && questions.length > 0 && <QuestionList questions={questions} show="both" />}
    </>
  );
}
