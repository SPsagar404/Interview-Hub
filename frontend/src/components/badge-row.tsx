import type { ReactNode } from 'react';
import { AI_POLICIES, formatMonth, plural, ROUNDS, TIERS } from '@/lib/format';
import type { Question } from '@/lib/types';

const TIER_TONE = { VERIFIED: 'text-good-text', REPORTED: 'text-info-text', UNCONFIRMED: 'text-warn-text' };
const AI_TONE = { ALLOWED: 'text-good-text', PROHIBITED: 'text-danger-text', EXPECTED: 'text-info-text', UNKNOWN: 'text-subtle' };

function Badge({ tone, mono, title, children }: { tone: string; mono?: boolean; title?: string; children: ReactNode }) {
  return (
    <li title={title} className={`tint inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-sm px-2 text-xs font-medium ${mono ? 'num' : ''} ${tone}`}>
      {children}
    </li>
  );
}

/** Shape as well as colour, so the tier reads without colour vision. */
function TierIcon({ tier }: { tier: Question['verificationTier'] }) {
  return (
    <svg viewBox="0 0 12 12" className="size-3 flex-none" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      {tier === 'VERIFIED' ? <path d="m2 6.4 2.6 2.6L10 3.4" /> : <circle cx="6" cy="6" r="3.6" strokeDasharray={tier === 'UNCONFIRMED' ? '2 1.8' : undefined} />}
    </svg>
  );
}

export type Badged = Pick<Question, 'roundType' | 'askedMonth' | 'askedMonthPrecision' | 'verificationTier' | 'timesReported' | 'aiPolicy' | 'archived'>;

/**
 * The product's signature. Every question, in every view, renders this row.
 * Round, month and tier stay together when it wraps.
 */
/** Says nothing when there is nothing to say: one report and an unknown AI policy are the usual case. */
export function BadgeRow({ question: q, className = '' }: { question: Badged; className?: string }) {
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      <ul className="flex flex-wrap gap-1.5" aria-label="Round, month asked and verification">
        <Badge tone="text-accent-text">{ROUNDS[q.roundType].label}</Badge>
        <Badge tone="text-subtle" mono title={q.askedMonthPrecision === 'approx' ? 'Month asked, approximate' : 'Month asked'}>
          {q.askedMonth && q.askedMonthPrecision === 'approx' && <span aria-label="about">~</span>}
          {formatMonth(q.askedMonth)}
        </Badge>
        <Badge tone={TIER_TONE[q.verificationTier]}><TierIcon tier={q.verificationTier} />{TIERS[q.verificationTier]}</Badge>
      </ul>
      {(q.timesReported > 1 || q.aiPolicy !== 'UNKNOWN' || q.archived) && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Reports and AI policy">
          {q.timesReported > 1 && <Badge tone="text-subtle" mono>{plural(q.timesReported, 'report')}</Badge>}
          {q.aiPolicy !== 'UNKNOWN' && <Badge tone={AI_TONE[q.aiPolicy]}>{AI_POLICIES[q.aiPolicy]}</Badge>}
          {q.archived && <Badge tone="text-warn-text">Archived</Badge>}
        </ul>
      )}
    </div>
  );
}
