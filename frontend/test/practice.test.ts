import { describe, expect, it } from 'vitest';
import { parseAnswer } from '@/lib/answer';
import { getPractice, parsePractice } from '@/lib/practice';

describe('practice files', () => {
  const pages = getPractice();
  it('hold at least 40 Java questions, with no title twice', () => {
    const questions = pages.filter((p) => p.topic === 'Java' && p.kind === 'Questions').flatMap((p) => p.items.map((i) => i.title));
    expect(questions.length).toBeGreaterThanOrEqual(40);
    expect(new Set(questions).size).toBe(questions.length);
  });
  it.each(pages.map((p) => [p.slug, p] as const))('%s is well formed', (_, p) => {
    expect(p.items.length).toBeGreaterThan(4);
    for (const i of p.items) {
      expect(i.text.length, i.title).toBeGreaterThan(40);
      expect(i.text.match(/^```/gm)?.length ?? 0, i.title).toSatisfy((n: number) => n % 2 === 0);
      for (const b of parseAnswer(i.text)) if (b.kind === 'table') for (const r of b.rows) expect(r.length, i.title).toBe(b.head.length);
      if (p.kind !== 'Quizzes') expect(i.options).toEqual([]);
      else {
        expect(i.options.filter((o) => o.right), i.text).toHaveLength(1);
        expect(i.options.length).toBeGreaterThan(1);
        expect(i.why.length).toBeGreaterThan(20);
      }
    }
  });
  it('say how their code was tested', () => {
    for (const p of pages) if (p.items.some((i) => i.text.includes('```'))) expect(p.checked, p.slug).toBeTruthy();
  });
  it('never repeat a question, on any page', () => {
    const titles = pages.filter((p) => p.kind !== 'Quizzes' && p.kind !== 'Comparisons').flatMap((p) => p.items.map((i) => i.title));
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });
  it('refuse a file with something missing', () => {
    expect(() => parsePractice('x', '# T\ntopic: Java\nkind: Poems\nabout: a')).toThrow('known kind');
    expect(() => parsePractice('x', '# T\nkind: Programs\nabout: a')).toThrow('topic');
  });
  it('can hold tables', () => {
    expect(parseAnswer('Hi\n| | A |\n| `x` | 1 |')).toEqual([
      { kind: 'text', parts: [{ kind: 'text', text: 'Hi' }] },
      { kind: 'table', head: [[], [{ kind: 'text', text: 'A' }]], rows: [[[{ kind: 'code', text: 'x' }], [{ kind: 'text', text: '1' }]]] },
    ]);
  });
});
