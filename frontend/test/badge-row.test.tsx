import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BadgeRow } from '@/components/badge-row';
import { AI_POLICIES, ROUNDS, TIERS } from '@/lib/format';
import type { Question } from '@/lib/types';

const base: Question = {
  id: 'q', body: 'Why?', roundType: 'TAKE_HOME', askedMonth: '2026-12', askedMonthPrecision: 'exact', verificationTier: 'VERIFIED',
  timesReported: 1, aiPolicy: 'ALLOWED', archived: false, difficulty: null, company: null, roles: [], category: null,
};
const text = (q: Partial<Question>) => renderToStaticMarkup(<BadgeRow question={{ ...base, ...q }} />).replace(/<[^>]+>/g, '|');

describe('month, tier and round appear on every question', () => {
  it('for every value', () => {
    for (const roundType of Object.keys(ROUNDS) as Question['roundType'][])
      for (const verificationTier of Object.keys(TIERS) as Question['verificationTier'][])
        for (const aiPolicy of Object.keys(AI_POLICIES) as Question['aiPolicy'][]) {
          const out = text({ roundType, verificationTier, aiPolicy });
          for (const part of [ROUNDS[roundType].label, 'Dec 2026', TIERS[verificationTier]]) expect(out).toContain(part);
          expect(out.includes(AI_POLICIES[aiPolicy])).toBe(aiPolicy !== 'UNKNOWN');
        }
  });

  it('shows the number of reports when there is more than one', () => {
    expect(text({ timesReported: 3 })).toContain('3 reports');
    expect(text({ timesReported: 1 })).not.toContain('report');
  });

  it('even when the month is not known', () => {
    expect(text({ askedMonth: null })).toContain('Month unknown');
  });

  it('any file that prints a question body also renders the badge row', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'));
    const printing = files.filter((f) => /[{(](?!errors\.)[\w.]+\.body[})]/.test(readFileSync(join('src', f), 'utf8')));
    expect(printing.length).toBeGreaterThan(1);
    for (const f of printing) expect(readFileSync(join('src', f), 'utf8'), f).toContain('<BadgeRow');
  });
});
