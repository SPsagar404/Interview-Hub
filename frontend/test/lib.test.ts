import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatMonth, monthsBefore } from '@/lib/format';
import { apiQuery, pageHref, parseSearch } from '@/lib/search-params';

const now = new Date('2026-02-28T00:00:00Z');
const parse = (s: string) => parseSearch(new URLSearchParams(s));

describe('months', () => {
  it('formats and steps across years', () => {
    expect(formatMonth('2026-01')).toBe('Jan 2026');
    expect(monthsBefore(now, 3)).toBe('2025-11');
  });
});

describe('search links', () => {
  it('drops bad values instead of failing', () => {
    expect(parse('q= upi &round=NOPE&since=99&page=-2')).toEqual({ q: 'upi', round: undefined, since: undefined, page: 1 });
    expect(parse('q=&round=&since=')).toEqual({ q: '', round: undefined, since: undefined, page: 1 });
  });
  it('turns a range into a month', () => {
    expect(apiQuery(parse('since=3&round=DOMAIN'), now)).toBe('page=1&round=DOMAIN&since=2025-12');
  });
  it('keeps filters when paging', () => {
    expect(pageHref(parse('q=c%2B%2B&since=6'), 2)).toBe('/search?q=c%2B%2B&since=6&page=2');
  });
});

describe('rule 4: public pages are static with ISR', () => {
  const pages = ['', 'companies/', 'company/[slug]/', 'company/[slug]/[role]/', 'roles/', 'role/[slug]/', 'topics/', 'topic/[slug]/', 'rounds/', 'question/[id]/'];
  it.each(pages)('/%s', (path) => {
    const source = readFileSync(`src/app/${path}page.tsx`, 'utf8');
    expect(source).toContain('export const revalidate = 3600;');
    expect(source).not.toMatch(/'use client'|force-dynamic|searchParams|cookies\(|headers\(/);
    expect(existsSync(`src/app/${path}loading.tsx`)).toBe(false); // streaming would turn a 404 into a 200
  });
});
