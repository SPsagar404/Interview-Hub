import type { ReactNode } from 'react';
import { PageHead } from './ui';

export function ProsePage({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <>
      <PageHead title={title}><p className="mt-2 max-w-[62ch] text-[15px] text-subtle">{lead}</p></PageHead>
      <div className="wrap grid gap-6 pt-7 text-[15px] leading-[1.7] [&_h2]:text-[17px] [&_h2]:font-semibold [&_p]:max-w-[68ch]">{children}</div>
    </>
  );
}
