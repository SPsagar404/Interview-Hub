import { notFound } from 'next/navigation';
import { cache } from 'react';
import type * as T from './types';

export const REVALIDATE = 3600;

/**
 * Server-side reads. A 404 from the API is a 404 page: that is how coverage thresholds reach the site.
 * Any other failure throws, so ISR keeps serving the last good page.
 */
async function read<R>(path: string): Promise<R> {
  const base = process.env.API_URL;
  if (!base) throw new Error('API_URL is not set. Copy .env.example to .env.');
  const res = await fetch(base + path, {
    headers: { 'x-internal-key': process.env.INTERNAL_API_KEY ?? '' },
    next: { revalidate: REVALIDATE },
  });
  if (res.status === 404 || res.status === 400) notFound();
  if (!res.ok) throw new Error(`API ${res.status} for ${path}`);
  return res.json() as Promise<R>;
}

const seg = encodeURIComponent;

export const getStats = cache(() => read<T.Stats>('/stats'));
export const getTrending = () => read<T.Trending>('/trending');
export const getCompanies = () => read<T.CompanySummary[]>('/companies');
export const getCompany = cache((slug: string) => read<T.Company>(`/companies/${seg(slug)}`));
export const getCompanyRole = cache((slug: string, role: string) =>
  read<T.CompanyRole>(`/companies/${seg(slug)}/roles/${seg(role)}`));
export const getRoles = () => read<T.RoleSummary[]>('/roles');
export const getRole = cache((slug: string) => read<T.Role>(`/roles/${seg(slug)}`));
export const getTopics = () => read<T.TopicSummary[]>('/categories');
/** Topics with answers, each with its questions. */
export const getStudyTopics = async () => Promise.all((await getTopics()).filter((t) => t.isStudy).map((t) => getTopic(t.slug)));
export const getTopic = cache((slug: string) => read<T.Topic>(`/categories/${seg(slug)}`));
export const getQuestion = cache((id: string) => read<T.QuestionDetail>(`/questions/${seg(id)}`));
export const getCompanyQuestions = (slug: string) => read<T.QuestionPage>(`/questions?company=${seg(slug)}&pageSize=5`);
export const getSitemap = cache(() => read<T.SitemapEntry[]>('/sitemap'));

/** Build-time params for one kind of page, taken from the sitemap so they always match the thresholds. */
export async function pathsMatching(pattern: RegExp): Promise<string[][]> {
  return (await getSitemap()).flatMap(({ path }) => {
    const match = pattern.exec(path);
    return match ? [match.slice(1)] : [];
  });
}
