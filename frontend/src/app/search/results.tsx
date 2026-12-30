'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { QuestionList } from '@/components/question-items';
import { SearchForm } from '@/components/search-form';
import { plural } from '@/lib/format';
import { apiQuery, pageHref, parseSearch } from '@/lib/search-params';
import type { QuestionPage } from '@/lib/types';

type Result = { key: string; data?: QuestionPage; error?: string };

export function Results() {
  const params = useSearchParams();
  const search = parseSearch(new URLSearchParams(params));
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>({ key: '' });
  const query = apiQuery(search);
  const key = `${attempt}:${query}`;
  const loading = result.key !== key;

  useEffect(() => {
    const abort = new AbortController();
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/questions?${query}`, { signal: abort.signal })
      .then(async (res) => {
        if (res.status === 429) throw new Error('Too many searches in a short time. Wait a minute, then try again.');
        if (!res.ok) throw new Error('Search is not working right now. Try again in a moment.');
        setResult({ key, data: (await res.json()) as QuestionPage });
      })
      .catch((e: Error) => {
        if (abort.signal.aborted) return;
        setResult({ key, error: e instanceof TypeError ? 'Could not reach the archive. Check your connection, then try again.' : e.message });
      });
    return () => abort.abort();
  }, [key, query]);

  const { data, error } = result;
  const pages = data ? Math.ceil(data.total / data.pageSize) : 0;
  return (
    <>
      <div className="border-b border-line bg-surface">
        <div className="wrap pt-7 pb-7">
          <h1 className="text-[27px] font-semibold leading-[1.2] tracking-[-0.022em]">Search questions</h1>
          <SearchForm key={params.toString()} q={search.q} round={search.round} since={search.since} />
        </div>
      </div>
      <div className="wrap min-h-[60vh] pt-5" aria-busy={loading}>
        <p role="status" className="mb-3 flex min-h-6 items-center text-subtle">
          {loading ? 'Searching' : data ? `${plural(data.total, 'question')}, freshest first` : ''}
        </p>
        {!loading && data && data.matchedRoles.some((r) => r.hasPage) && (
          <ul aria-label="Matching roles" className="mb-3 flex flex-wrap gap-2">
            {data.matchedRoles.filter((r) => r.hasPage).map((r) => (
              <li key={r.slug}><Link href={`/role/${r.slug}`} className="btn border border-control bg-surface hover:border-ink">All {r.name} questions</Link></li>
            ))}
          </ul>
        )}
        {!loading && error && (
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-5" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn border border-control bg-surface hover:border-ink">Try again</button>
          </div>
        )}
        {!loading && data?.total === 0 && (
          <div className="panel p-5">
            <p className="font-semibold">Nothing matches that search.</p>
            <p className="mt-1 text-subtle">Try fewer words, or a longer time range. You can also <Link href="/companies" className="font-medium text-accent-dark underline">browse by company</Link>.</p>
          </div>
        )}
        {data && data.items.length > 0 && !error && (
          <div className={loading ? 'opacity-60' : ''}>
            <QuestionList questions={data.items} show="both" />
            {pages > 1 && (
              <nav aria-label="Result pages" className="mt-4 flex items-center justify-between gap-3">
                {search.page > 1 ? <Link href={pageHref(search, search.page - 1)} className="btn border border-control bg-surface hover:border-ink">Previous</Link> : <span />}
                <span className="num text-subtle">Page {data.page} of {pages}</span>
                {search.page < pages ? <Link href={pageHref(search, search.page + 1)} className="btn border border-control bg-surface hover:border-ink">Next</Link> : <span />}
              </nav>
            )}
          </div>
        )}
      </div>
    </>
  );
}
