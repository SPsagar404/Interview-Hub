import { Fragment } from 'react';
import { highlight, type Token } from '@/lib/highlight';
import { CopyButton } from './copy-button';
import { type Inline, parseAnswer } from '@/lib/answer';

const LANGUAGES: Record<string, string> = { java: 'Java', python: 'Python', sql: 'SQL', tsx: 'React', ts: 'TypeScript', js: 'JavaScript', bash: 'Shell', json: 'JSON', yaml: 'YAML' };

const COLOURS: Record<Token['kind'], string | undefined> = { comment: 'text-muted-text', string: 'text-good-text', keyword: 'font-medium text-info-text', note: 'text-warn-text', text: undefined };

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
            <div key={i} className="min-w-0 rounded-card border border-line bg-bg text-[13px]">
              <div className="flex items-center justify-between border-b border-line pl-4"><p className="text-xs font-medium text-muted-text">{name}</p><CopyButton text={b.text} /></div>
              {/* Long lines scroll inside the box, so it takes keyboard focus. */}
              <pre role="region" aria-label={`${name} code`} tabIndex={0} className="overflow-x-auto px-4 py-3.5 font-mono leading-[1.7]">
                <code>{highlight(b.text, b.lang).map((t, j) => <span key={j} className={COLOURS[t.kind]}>{t.text}</span>)}</code>
              </pre>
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
