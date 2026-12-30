import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Answer } from '@/components/answer';
import { parseAnswer } from '@/lib/answer';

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
