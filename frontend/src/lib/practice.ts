import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const KINDS = ['Questions', 'Programs', 'Comparisons', 'Cheat sheets', 'Quizzes'] as const;
export interface PracticeItem { title: string; text: string; options: { text: string; right: boolean }[]; why: string }
export interface Practice { slug: string; title: string; topic: string; kind: (typeof KINDS)[number]; about: string; checked: string | null; items: PracticeItem[] }

/**
 * Study material we wrote. It is kept in files, away from the reported questions in the database,
 * so it can never be counted, searched or shown as something a company asked.
 * Format: "# title", "topic:", "kind:", "about:", "checked:" (how the code was tested), then "### item". A quiz item has "( )" and "(x)" lines, then the reason.
 */
export function parsePractice(slug: string, source: string): Practice {
  const [head = '', ...parts] = source.replace(/\r\n/g, '\n').split(/^### /m);
  const field = (name: string) => {
    const value = new RegExp(`^${name}: (.+)$`, 'm').exec(head)?.[1]?.trim();
    if (!value) throw new Error(`content/practice/${slug}.md needs "${name}:"`);
    return value;
  };
  const kind = KINDS.find((k) => k === field('kind'));
  const title = /^# (.+)$/m.exec(head)?.[1]?.trim();
  if (!kind || !title) throw new Error(`content/practice/${slug}.md needs a "# title" and a known kind`);
  const items = parts.map((part) => {
    const text = part.slice(part.indexOf('\n')).trim();
    const options = [...text.matchAll(/^\(([x ])\) (.+)$/gm)];
    const [first, last] = [options[0], options.at(-1)];
    return {
      title: part.slice(0, part.indexOf('\n')).trim(),
      text: first ? text.slice(0, first.index).trim() : text,
      options: options.map((o) => ({ text: o[2]!.trim(), right: o[1] === 'x' })),
      why: last ? text.slice(last.index + last[0].length).trim() : '',
    };
  });
  return { slug, title, topic: field('topic'), kind, about: field('about'), checked: /^checked: (.+)$/m.exec(head)?.[1]?.trim() ?? null, items };
}

let all: Practice[] | undefined;
const TOPICS = ['Java', 'Spring Boot', 'SQL', 'React', 'Python', 'Node.js', 'System design', 'AI engineering', 'Data engineering', 'DevOps and networking', 'Testing'];
const place = (p: Practice) => (TOPICS.includes(p.topic) ? TOPICS.indexOf(p.topic) : TOPICS.length);

/** In reading order: by topic, then questions first, then programs, comparisons, cheat sheets and quizzes. */
export function getPractice(): Practice[] {
  const dir = join(process.cwd(), 'content', 'practice');
  all ??= readdirSync(dir).filter((f) => f.endsWith('.md'))
    .map((f) => parsePractice(f.slice(0, -3), readFileSync(join(dir, f), 'utf8')))
    .sort((a, b) => place(a) - place(b) || a.topic.localeCompare(b.topic) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.title.localeCompare(b.title));
  return all;
}

export const practiceTopics = (pages: Practice[]) => [...new Set(pages.map((p) => p.topic))];

const NOUN = { Questions: 'question', Programs: 'program', Comparisons: 'comparison', 'Cheat sheets': 'section', Quizzes: 'question' };
export const countLabel = (p: Practice) => `${p.items.length} ${NOUN[p.kind]}${p.items.length === 1 ? '' : 's'}`;
