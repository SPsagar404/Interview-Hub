import { coverageFacts, CoverageView, FactLine } from '@/components/coverage-view';
import { StructuredData } from '@/components/structured-data';
import { PageHead } from '@/components/ui';
import { getRole, pathsMatching } from '@/lib/api';
import { formatMonth, plural } from '@/lib/format';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await pathsMatching(/^\/role\/([^/]+)$/)).map(([slug]) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const d = await getRole((await params).slug);
  return pageMeta(`/role/${d.slug}`, `${d.name} interview questions`,
    `${plural(d.liveCount + d.archivedCount, `${d.name} interview question`)} from ${d.companies.length} companies. Last asked ${formatMonth(d.lastAskedMonth)}.`);
}

export default async function RolePage({ params }: Props) {
  const d = await getRole((await params).slug);
  return (
    <>
      <StructuredData type="CollectionPage" path={`/role/${d.slug}`} name={`${d.name} interview questions`} crumbs={[{ href: '/roles', label: 'Roles' }]} />
      <PageHead crumbs={[{ href: '/roles', label: 'Roles' }]} title={`${d.name} interview questions`}>
        <p className="mt-1.5 max-w-[70ch] text-[15px] text-subtle">Also advertised as {d.titleVariants.join(', ')}.</p>
        <FactLine items={coverageFacts(d)} />
      </PageHead>
      <CoverageView data={{ ...d, roles: [] }} show="both" name={d.name} />
    </>
  );
}
