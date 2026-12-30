import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RoundType } from '@prisma/client';

export interface TopicQuestion { roundType: RoundType; roles: string[]; body: string; answer: string }

/** Invented sample questions with full answers, one file per topic. `### round | roles | question`, then the answer. */
export const TOPICS = ['java', 'spring-boot', 'sql', 'react', 'python'].map((slug) => {
  const [head, ...parts] = readFileSync(join(process.cwd(), 'seed', 'topics', `${slug}.md`), 'utf8').replace(/\r\n/g, '\n').split(/^### /m);
  const questions = parts.map((part): TopicQuestion => {
    const line = part.slice(0, part.indexOf('\n'));
    const [roundType, roles, body] = line.split(' | ');
    if (!body) throw new Error(`seed/topics/${slug}.md: "${line}" needs a round, roles and a question`);
    return { roundType: roundType as RoundType, roles: roles!.split(', '), body, answer: part.slice(line.length).trim() };
  });
  return { slug, name: head!.replace(/^# /, '').trim(), questions };
});
