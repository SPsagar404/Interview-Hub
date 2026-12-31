export type Token = { kind: 'comment' | 'string' | 'keyword' | 'note' | 'text'; text: string };

const JS = 'const let var function return if else for while of in new import export from type default async await throw try catch finally null undefined true false typeof as interface';
const WORDS: Record<string, string> = {
  java: 'package import public private protected static final class record interface enum extends implements new return if else for while try catch finally throw throws synchronized volatile void int long double boolean var this super null true false instanceof',
  python: 'def return if elif else for while in not and or is import from as with try except finally raise yield lambda class global pass None True False',
  sql: 'SELECT FROM WHERE GROUP BY ORDER HAVING LIMIT OFFSET JOIN LEFT INNER ON AS AND OR NOT IN EXISTS NULL IS LIKE DISTINCT OVER PARTITION ROWS RANGE BETWEEN INTERVAL PRECEDING CURRENT ROW DESC ASC CREATE TABLE UNIQUE INDEX PRIMARY KEY CHECK INSERT INTO VALUES UPDATE SET DELETE BEGIN COMMIT FOR EXPLAIN ANALYZE',
  tsx: JS, ts: JS, js: JS,
};
const COMMENT: Record<string, string> = { python: '#[^\\n]*', sql: '--[^\\n]*' };

/** Enough colour to scan code by. It only splits the text: joined up again, the tokens are the source. */
export function highlight(code: string, lang: string): Token[] {
  const words = WORDS[lang];
  if (!words) return [{ kind: 'text', text: code }];
  const parts = [
    `(?<comment>${COMMENT[lang] ?? '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/'})`,
    `(?<string>"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'${COMMENT[lang] || lang === 'java' ? '' : '|`(?:\\\\.|[^`\\\\])*`'})`,
    ...(lang === 'sql' ? [] : ['(?<note>@\\w+)']),
    `(?<keyword>\\b(?:${words.split(' ').join('|')})\\b)`,
  ];
  const tokens: Token[] = [];
  let end = 0;
  for (const m of code.matchAll(new RegExp(parts.join('|'), 'g'))) {
    if (m.index > end) tokens.push({ kind: 'text', text: code.slice(end, m.index) });
    const kind = Object.entries(m.groups!).find(([, v]) => v !== undefined)![0] as Token['kind'];
    tokens.push({ kind, text: m[0] });
    end = m.index + m[0].length;
  }
  if (end < code.length) tokens.push({ kind: 'text', text: code.slice(end) });
  return tokens;
}
