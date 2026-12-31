export type Inline = { kind: 'text' | 'bold' | 'code'; text: string };
export type Block = { kind: 'code'; lang: string; text: string } | { kind: 'list'; items: Inline[][] } | { kind: 'table'; head: Inline[][]; rows: Inline[][][] } | { kind: 'text'; parts: Inline[] };

/** `code` first, so ** inside code stays as it is. */
export const parseInline = (text: string): Inline[] =>
  text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).filter(Boolean).map((t) => {
    if (t.length > 2 && t.startsWith('`') && t.endsWith('`')) return { kind: 'code', text: t.slice(1, -1) };
    if (t.length > 4 && t.startsWith('**') && t.endsWith('**')) return { kind: 'bold', text: t.slice(2, -2) };
    return { kind: 'text', text: t };
  });

/**
 * Answers use a small part of Markdown: paragraphs, "- " lists, "| a | b |" tables, **bold**, `code` and fenced code.
 * It makes data for React to print, never HTML, so nothing in an answer can run on the page.
 */
export function parseAnswer(source: string): Block[] {
  const blocks: Block[] = [];
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let text: string[] = [];
  let items: string[] = [];
  let cells: string[][] = [];
  const flush = () => {
    if (text.length) blocks.push({ kind: 'text', parts: parseInline(text.join(' ')) });
    if (items.length) blocks.push({ kind: 'list', items: items.map(parseInline) });
    if (cells.length) blocks.push({ kind: 'table', head: cells[0]!.map(parseInline), rows: cells.slice(1).map((r) => r.map(parseInline)) });
    text = [];
    items = [];
    cells = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = /^```\s*(\w*)\s*$/.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      while (++i < lines.length && !/^```\s*$/.test(lines[i]!)) code.push(lines[i]!);
      blocks.push({ kind: 'code', lang: fence[1]!.toLowerCase(), text: code.join('\n') });
    } else if (!line.trim()) flush();
    else if (/^\|.*\|\s*$/.test(line)) {
      if (text.length || items.length) flush();
      cells.push(line.trim().slice(1, -1).split('|').map((c) => c.trim()));
    } else if (line.startsWith('- ')) {
      if (text.length) flush();
      items.push(line.slice(2).trim());
    } else if (items.length) items.push(`${items.pop()} ${line.trim()}`);
    else text.push(line.trim());
  }
  flush();
  return blocks;
}
