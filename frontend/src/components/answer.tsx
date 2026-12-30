import { Fragment } from 'react';
import { type Inline, parseAnswer } from '@/lib/answer';

const LANGUAGES: Record<string, string> = { java: 'Java', python: 'Python', sql: 'SQL', tsx: 'React', ts: 'TypeScript', js: 'JavaScript', bash: 'Shell', json: 'JSON', yaml: 'YAML' };

const Parts = ({ parts }: { parts: Inline[] }) => parts.map((p, i) => {
  if (p.kind === 'code') return <code key={i} className="rounded-sm bg-bg px-1 py-0.5 font-mono text-[0.92em] [overflow-wrap:anywhere]">{p.text}</code>;
  if (p.kind === 'bold') return <strong key={i} className="font-semibold">{p.text}</strong>;
  return <Fragment key={i}>{p.text}</Fragment>;
});

export function Answer({ source, reviewed }: { source: string; reviewed: boolean }) {
  return (
    <div className="grid min-w-0 gap-3.5 text-[15px] leading-[1.7]">
      {parseAnswer(source).map((b, i) => {
        if (b.kind === 'code') {
          const name = LANGUAGES[b.lang] ?? 'Code';
          return (
            // Long lines scroll inside the box, so it takes keyboard focus.
            <div key={i} role="region" aria-label={`${name} code`} tabIndex={0} className="overflow-x-auto rounded-card border border-line bg-bg">
              <p className="sticky left-0 border-b border-line px-4 py-1.5 text-xs font-medium text-muted-text">{name}</p>
              <pre className="px-4 py-3 font-mono text-[13px] leading-[1.65]"><code>{b.text}</code></pre>
            </div>
          );
        }
        if (b.kind === 'list') return <ul key={i} className="max-w-[72ch] list-disc space-y-1.5 pl-5">{b.items.map((parts, j) => <li key={j}><Parts parts={parts} /></li>)}</ul>;
        return <p key={i} className="max-w-[72ch]"><Parts parts={b.parts} /></p>;
      })}
      {!reviewed && <p className="text-xs text-warn-text">This answer was drafted with AI, and a person has not checked it yet.</p>}
    </div>
  );
}
