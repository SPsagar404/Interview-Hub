import { NameList } from '@/components/name-list';
import { NothingYet, PageHead } from '@/components/ui';
import { getRoles } from '@/lib/api';
import { pageMeta } from '@/lib/metadata';

export const revalidate = 3600;
export const metadata = pageMeta('/roles', 'Roles', 'Reported technical interview questions grouped by role, from backend to engineering manager.');

export default async function Roles() {
  const roles = await getRoles();
  return (
    <>
      <PageHead title="Roles"><p className="mt-2 max-w-[62ch] text-[15px] text-subtle">What different companies ask for the same job.</p></PageHead>
      <div className="wrap pt-7">{roles.length > 0
        ? <NameList items={roles.map((r) => ({ href: `/role/${r.slug}`, name: r.name, note: r.family, count: r.questionCount }))} />
        : <NothingYet what="A role gets its page once it has twenty reported questions." />}</div>
    </>
  );
}
