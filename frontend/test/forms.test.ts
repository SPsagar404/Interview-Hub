import { describe, expect, it } from 'vitest';
import { addQuestionForm, countWords, daysUntil, debriefForm, registerForm, safeNext, timeLeft, trackForm } from '@/lib/forms';

describe('safeNext', () => {
  it('keeps paths on this site and drops everything else', () => {
    expect(safeNext('/question/abc?x=1')).toBe('/question/abc?x=1');
    for (const bad of [null, '', '//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)']) expect(safeNext(bad)).toBe('/me/interviews');
  });
});

describe('daysUntil', () => {
  const now = new Date(2026, 11, 28, 23, 30);
  const at = (d: number, h: number) => new Date(2026, 11, d, h).toISOString();
  it('counts calendar days, not 24-hour blocks', () => {
    expect(daysUntil(at(28, 1), now)).toBe('today');
    expect(daysUntil(at(29, 0), now)).toBe('tomorrow');
    expect(daysUntil(at(37, 9), now)).toBe('in 9 days');
    expect(daysUntil(at(27, 23), now)).toBe('yesterday');
    expect(daysUntil(at(20, 9), now)).toBe('8 days ago');
  });
});

describe('forms', () => {
  it('cleans and checks sign-up fields', () => {
    expect(registerForm.parse({ email: ' A@B.co ', handle: 'Asha_1', password: '1234567890' })).toEqual({ email: 'a@b.co', handle: 'asha_1', password: '1234567890' });
    expect(registerForm.safeParse({ email: 'x', handle: 'a b', password: 'short' }).error!.issues).toHaveLength(3);
  });
  it('sends interview times as UTC', () => {
    const base = { companyName: 'Zoho', roleTitle: 'QA', roundType: 'DOMAIN' };
    expect(trackForm.parse({ ...base, scheduledAt: '2027-01-06T11:00' }).scheduledAt).toBe(new Date(2027, 0, 6, 11).toISOString());
    expect(trackForm.safeParse({ ...base, scheduledAt: '' }).success).toBe(false);
  });
});

describe('debriefs', () => {
  const base = { companyName: 'Zoho', roleTitle: 'QA', roundType: 'DOMAIN', askedMonth: '2026-12', aiPolicy: 'UNKNOWN', durationMin: '', questions: ['How does a B-tree split?'], notes: '' };
  it('names the exact question that needs work', () => {
    expect(debriefForm.parse(base).durationMin).toBeUndefined();
    const bad = debriefForm.safeParse({ ...base, durationMin: '1.5', questions: [...base.questions, 'short'] });
    expect(bad.error!.issues.map((i) => i.path.join('.')).sort()).toEqual(['durationMin', 'questions.1']);
  });
  it('counts down to the review deadline', () => {
    const now = new Date('2026-12-28T10:00:00Z');
    expect(timeLeft('2026-12-29T10:00:00Z', now)).toEqual({ text: '24 h left', late: false });
    expect(timeLeft('2026-12-28T10:40:00Z', now)).toEqual({ text: '40 min left', late: false });
    expect(timeLeft('2026-12-28T07:00:00Z', now)).toEqual({ text: '3 h overdue', late: true });
  });
});

describe('admin forms', () => {
  it('needs a real web link, and turns blank choices into null', () => {
    const base = { body: 'How does a B-tree split?', sourceUrl: 'https://example.com/a', companyName: 'Zoho', askedMonth: '2026-12', roleIds: ['r1', 'r2'], categoryId: 'c1', roundType: 'DOMAIN', aiPolicy: 'UNKNOWN', tier: 'REPORTED' };
    expect(addQuestionForm.parse(base)).toMatchObject({ roleIds: ['r1', 'r2'], categoryId: 'c1' });
    expect(addQuestionForm.parse({ ...base, categoryId: '' }).categoryId).toBeNull();
    for (const sourceUrl of ['', 'example.com', 'javascript:alert(1)']) expect(addQuestionForm.safeParse({ ...base, sourceUrl }).success).toBe(false);
  });
  it('counts words the way the API does', () => {
    expect([countWords(''), countWords('  one\n two  three ')]).toEqual([0, 3]);
  });
});
