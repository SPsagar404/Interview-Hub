import { describe, expect, it } from 'vitest';
import { fingerprint, normaliseBody } from '../src/db/fingerprint';
import { ARCHIVE_FLOOR, freshnessScore, monthStart } from '../src/db/freshness';
import { assertLocalDatabase } from '../src/db/local-only';
import { findRoles, suggestRoles } from '../src/roles/match';

describe('role names', () => {
  const roles = [
    { id: 'sde', title: 'Software engineer (SDE)', titleVariants: ['SDE', 'SDE 2', 'Software Engineer'] },
    { id: 'be', title: 'Backend engineer', titleVariants: ['SDE 2 Backend'] },
    { id: 'qa', title: 'QA automation engineer', titleVariants: ['SDET'] },
  ];
  it('finds the longest name and leaves the other words', () => {
    expect(findRoles('sde 2 backend razorpay', roles)).toEqual({ found: [{ phrase: 'sde 2 backend', roleIds: ['be'] }], rest: ['razorpay'] });
    expect(findRoles('SDET', roles).found[0]!.roleIds).toEqual(['qa']);
    expect(findRoles('back-end developer', roles).found[0]!.roleIds).toEqual(['be']);
    expect(findRoles('system design ??', roles)).toEqual({ found: [], rest: ['system', 'design', '??'] });
    expect(findRoles('', roles)).toEqual({ found: [], rest: [] });
  });
  it('suggests every role a job title could mean', () => {
    expect(suggestRoles('SDE 2 Backend', roles).sort()).toEqual(['be', 'sde']);
    expect(suggestRoles('Software Engineer, Payments', roles)).toEqual(['sde']);
    expect(suggestRoles('Chef', roles)).toEqual([]);
  });
});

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
