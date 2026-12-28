import { describe, expect, it } from 'vitest';
import { fingerprint, normaliseBody } from '../src/db/fingerprint';
import { ARCHIVE_FLOOR, freshnessScore, monthStart } from '../src/db/freshness';
import { assertLocalDatabase } from '../src/db/local-only';

describe('fingerprint', () => {
  it('ignores case, punctuation and spacing', () => {
    expect(fingerprint('a', 'What’s a  B-tree?')).toBe(fingerprint('a', "whats a b tree"));
  });
  it('keeps companies apart', () => {
    expect(fingerprint('a', 'Same')).not.toBe(fingerprint('b', 'Same'));
  });
  it('keeps symbols and scripts that change meaning', () => {
    expect(normaliseBody('C++')).not.toBe(normaliseBody('C#'));
    expect(normaliseBody('हिन्दी?')).toBe('हिन्दी');
  });
});

describe('freshness', () => {
  const now = new Date('2026-12-28');
  it('halves after one half-life and is never above 1', () => {
    expect(freshnessScore('TAKE_HOME', monthStart(now, 6), now)).toBeCloseTo(0.5);
    expect(freshnessScore('TAKE_HOME', monthStart(now, -2), now)).toBe(1);
  });
  it('archives a year-old AI-augmented question but not an algorithm one', () => {
    const asked = monthStart(now, 12);
    expect(freshnessScore('AI_AUGMENTED', asked, now)).toBeLessThan(ARCHIVE_FLOOR);
    expect(freshnessScore('ALGORITHM_SCREEN', asked, now)).toBeGreaterThan(ARCHIVE_FLOOR);
  });
});

describe('local database guard', () => {
  it('allows this machine only', () => {
    expect(() => assertLocalDatabase('postgresql://u:p@localhost:5433/x', 'development')).not.toThrow();
    expect(() => assertLocalDatabase('postgresql://u:p@db.example.com/x', 'development')).toThrow(/not a local/);
    expect(() => assertLocalDatabase('postgresql://u:p@localhost/x?host=db.example.com', 'development')).toThrow(/not a local/);
    expect(() => assertLocalDatabase('postgresql://u:p@localhost/x', 'production')).toThrow(/production/);
    expect(() => assertLocalDatabase(undefined, 'development')).toThrow(/not set/);
  });
});
