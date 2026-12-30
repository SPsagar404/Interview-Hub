import Link from 'next/link';
import { coverageFacts, CoverageView, FactLine } from '@/components/coverage-view';
import { StructuredData } from '@/components/structured-data';
import { PageHead } from '@/components/ui';
import { getCompany, pathsMatching } from '@/lib/api';
import { formatMonth, plural } from '@/lib/format';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await pathsMatching(/^\/company\/([^/]+)$/)).map(([slug]) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const c = await getCompany((await params).slug);
  return pageMeta(`/company/${c.slug}`, `${c.name} interview questions`,
    `${plural(c.liveCount + c.archivedCount, 'question')} asked in ${c.name} interviews, by role and round. Last asked ${formatMonth(c.lastAskedMonth)}.`);
}

export default async function CompanyPage({ params }: Props) {
  const c = await getCompany((await params).slug);
  const facts = coverageFacts(c);
  if (c.medianDurationMin) facts[3] = { label: 'typical length', value: `${c.medianDurationMin} min` };
  return (
    <>
      <StructuredData type="CollectionPage" path={`/company/${c.slug}`} name={`${c.name} interview questions`} crumbs={[{ href: '/companies', label: 'Companies' }]} />
      <PageHead crumbs={[{ href: '/companies', label: 'Companies' }]} title={`${c.name} interview questions`}
        action={<Link href={`/me/interviews?company=${encodeURIComponent(c.name)}`} className="btn flex-none border border-control bg-surface hover:border-ink">Track my interview</Link>}>
        {c.sector && <p className="mt-1.5 text-[15px] text-subtle">{c.sector}</p>}
        <FactLine items={facts} />
      </PageHead>
      <CoverageView data={{ ...c, companies: [] }} show="role" name={c.name} companySlug={c.slug} />
    </>
  );
}
