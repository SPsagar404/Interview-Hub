import type { MetadataRoute } from 'next';
import { getSitemap, getStats } from '@/lib/api';
import { getPractice } from '@/lib/practice';

export const revalidate = 3600;

const FIXED = ['/', '/companies', '/roles', '/topics', '/rounds', '/practice', '/contribute', '/how-we-verify'];
const LIMIT = 50_000; // the most one sitemap file may hold

/** The API lists only pages above their thresholds, so nothing here can be a 404. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ sampleData }, pages] = await Promise.all([getStats(), getSitemap()]);
  if (sampleData) return []; // invented questions are never offered to search engines
  const url = (path: string) => new URL(path, process.env.SITE_URL ?? 'http://localhost:3000').toString();
  // Question pages go last, so if there are ever too many, the pages that matter most stay in.
  const sorted = [...pages].sort((a, b) => Number(a.path.startsWith('/question/')) - Number(b.path.startsWith('/question/')));
  return [
    ...FIXED.map((path) => ({ url: url(path) })),
    ...getPractice().map((p) => ({ url: url(`/practice/${p.slug}`) })),
    ...sorted.map((p) => ({ url: url(p.path), ...(p.lastModified && { lastModified: p.lastModified }) })),
  ].slice(0, LIMIT);
}
