import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Answer } from '@/components/answer';
import { parseAnswer } from '@/lib/answer';
import { highlight } from '@/lib/highlight';

describe('answers', () => {
  it('reads paragraphs, lists and code', () => {
    expect(parseAnswer('One\ntwo **b** `c**d**`\n\n- x\n- y\n  more\n\n```SQL\nSELECT 1;\n\n- 2\n```\nEnd')).toEqual([
      { kind: 'text', parts: [{ kind: 'text', text: 'One two ' }, { kind: 'bold', text: 'b' }, { kind: 'text', text: ' ' }, { kind: 'code', text: 'c**d**' }] },
      { kind: 'list', items: [[{ kind: 'text', text: 'x' }], [{ kind: 'text', text: 'y more' }]] },
      { kind: 'code', lang: 'sql', text: 'SELECT 1;\n\n- 2' },
      { kind: 'text', parts: [{ kind: 'text', text: 'End' }] },
    ]);
  });
  it('survives odd input', () => {
    expect(parseAnswer('')).toEqual([]);
    expect(parseAnswer('```\nnever closed')).toEqual([{ kind: 'code', lang: '', text: 'never closed' }]);
    expect(parseAnswer('a `` ** b')).toEqual([{ kind: 'text', parts: [{ kind: 'text', text: 'a `` ** b' }] }]);
  });
  it('prints HTML as text, and says when nobody has checked it', () => {
    const html = renderToStaticMarkup(<Answer source={'<script>x</script>\n\n```java\nList<String> a;\n```'} reviewed={false} />);
    expect(html).not.toContain('<script>');
    expect(html).toContain('List&lt;String&gt; a;');
    expect(html).toContain('drafted with AI');
    expect(renderToStaticMarkup(<Answer source="ok" reviewed />)).not.toContain('drafted with AI');
  });
});

describe('code colours', () => {
  const kinds = (code: string, lang: string) => highlight(code, lang).filter((t) => t.kind !== 'text').map((t) => [t.kind, t.text]);
  it('never change the code', () => {
    for (const lang of ['java', 'python', 'sql', 'tsx', 'other'])
      for (const code of ['', 'int a = "x // y"; // new "z"', "it's `${a}` /* b\n */ @Bean # -- 'q", '"open'])
        expect(highlight(code, lang).map((t) => t.text).join('')).toBe(code);
  });
  it('know a comment from a string', () => {
    expect(kinds('String s = "a // b"; // new', 'java')).toEqual([['string', '"a // b"'], ['comment', '// new']]);
    expect(kinds('return newer # if', 'python')).toEqual([['keyword', 'return'], ['comment', '# if']]);
    expect(kinds("SELECT 'a--b' -- FROM", 'sql')).toEqual([['keyword', 'SELECT'], ['string', "'a--b'"], ['comment', '-- FROM']]);
  });
});
