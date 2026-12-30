import { coverageFacts, CoverageView, FactLine } from '@/components/coverage-view';
import { StructuredData } from '@/components/structured-data';
import { PageHead } from '@/components/ui';
import { getCompanyRole, pathsMatching } from '@/lib/api';
import { formatMonth, plural } from '@/lib/format';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
type Props = { params: Promise<{ slug: string; role: string }> };

export async function generateStaticParams() {
  return (await pathsMatching(/^\/company\/([^/]+)\/([^/]+)$/)).map(([slug, role]) => ({ slug, role }));
}

async function load({ params }: Props) {
  const { slug, role } = await params;
  return getCompanyRole(slug, role);
}

export async function generateMetadata(props: Props) {
  const c = await load(props);
  return pageMeta(`/company/${c.companySlug}/${c.roleSlug}`, `${c.companyName} ${c.roleTitle} interview questions`,
    `${plural(c.liveCount + c.archivedCount, 'question')} asked in ${c.companyName} interviews for ${c.roleTitle}. Last asked ${formatMonth(c.lastAskedMonth)}.`);
}

export default async function CompanyRolePage(props: Props) {
  const c = await load(props);
  return (
    <>
      <StructuredData type="CollectionPage" path={`/company/${c.companySlug}/${c.roleSlug}`} name={`${c.companyName} ${c.roleTitle} interview questions`} crumbs={[{ href: '/companies', label: 'Companies' }, { href: `/company/${c.companySlug}`, label: c.companyName }]} />
      <PageHead crumbs={[{ href: '/companies', label: 'Companies' }, { href: `/company/${c.companySlug}`, label: c.companyName }]} title={`${c.companyName} ${c.roleTitle} interview questions`}>
        <FactLine items={coverageFacts(c)} />
      </PageHead>
      <CoverageView data={{ ...c, companies: [], roles: [] }} show="role" name={`${c.companyName} ${c.roleTitle}`} />
    </>
  );
}
