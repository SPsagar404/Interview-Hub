'use client';

import { type ReactNode, useState } from 'react';

/** The reason is in the HTML behind "Show the answer", so the quiz works without scripts. Nothing is scored or saved. */
export function Quiz({ options, label, why }: { options: { text: string; right: boolean }[]; label: string; why: ReactNode }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const right = picked !== null && options[picked]!.right;
  return (
    <div className="mt-4 text-base">
      <div role="group" aria-label={label} className="grid gap-2">
        {options.map((o, i) => {
          const tone = picked === null || (i !== picked && !o.right) ? 'border-line hover:border-control' : o.right ? 'border-good-text text-good-text' : 'border-danger-text text-danger-text';
          return (
            <button key={o.text} type="button" aria-pressed={picked === i} onClick={() => { setPicked(i); setOpen(true); }} className={`flex min-h-11 items-center justify-between gap-3 rounded-sm border bg-surface px-3.5 py-2 text-left ${tone}`}>
              {o.text}
              {picked !== null && (o.right ? <span className="text-sm font-medium">Right answer</span> : i === picked && <span className="text-sm font-medium">Your answer</span>)}
            </button>
          );
        })}
      </div>
      <p role="status" className={`mt-3 font-semibold empty:hidden ${right ? 'text-good-text' : 'text-danger-text'}`}>{picked === null ? '' : right ? 'Correct.' : 'Not quite.'}</p>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="mt-1">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-accent-dark hover:underline">{open ? 'Hide the answer' : 'Show the answer'}</summary>
        <p className="mb-2">The answer is <strong className="font-semibold">{options.find((o) => o.right)?.text}</strong>.</p>
        {why}
      </details>
    </div>
  );
}
