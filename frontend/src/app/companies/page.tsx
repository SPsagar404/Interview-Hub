import { CompanyGrid } from '@/components/company-grid';
import { PageHead } from '@/components/ui';
import { getCompanies } from '@/lib/api';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
export const metadata = pageMeta('/companies', 'Companies', 'Companies with enough reported interview questions to have a page, with how recently each was asked.');

export default async function Companies() {
  const companies = await getCompanies();
  return (
    <>
      <PageHead title="Companies">
        <p className="mt-2 max-w-[62ch] text-[15px] text-subtle">{companies.length} companies with at least five reported questions. Others appear once they have enough.</p>
      </PageHead>
      <div className="wrap pt-7"><CompanyGrid companies={companies} /></div>
    </>
  );
}
