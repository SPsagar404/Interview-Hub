'use client';

import { ProsePage } from '@/components/prose-page';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <ProsePage title="This page did not load" lead="Something went wrong on our side.">
      <p><button type="button" onClick={reset} className="btn bg-accent-dark text-[13px] text-white hover:bg-accent-text">Try again</button></p>
    </ProsePage>
  );
}
