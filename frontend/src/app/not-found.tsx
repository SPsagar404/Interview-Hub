import Link from 'next/link';
import { ProsePage } from '@/components/prose-page';

export default function NotFound() {
  return (
    <ProsePage title="There is no page here" lead="The link may be wrong, or there are not enough reports yet for this page to be useful.">
      <p className="flex flex-wrap gap-2">
        <Link href="/companies" className="btn bg-accent-dark text-[13px] text-white hover:bg-accent-text">Browse companies</Link>
        <Link href="/search" className="btn border border-control bg-surface text-[13px] hover:border-ink">Search questions</Link>
      </p>
    </ProsePage>
  );
}
