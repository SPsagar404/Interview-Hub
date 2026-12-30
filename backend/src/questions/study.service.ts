import { Injectable } from '@nestjs/common';
import { QuestionStatus } from '@prisma/client';
import { answerKey, AnswersService } from './answers.service';
import type { StudyItemDto } from './coverage.dto';
import type { PageLink, QuestionDto } from './questions.dto';
import { QuestionsService } from './questions.service';

const ROWS = 500;
const ITEMS = 60;

/** A topic becomes a study page once at least half of its questions have an answer. */
export const isStudyTopic = (answered: number, questions: number) => answered > 0 && answered * 2 >= questions;

/** A topic as a study list: each wording once, with every company that asked it and its full answer. */
@Injectable()
export class StudyService {
  constructor(
    private readonly questions: QuestionsService,
    private readonly answers: AnswersService,
  ) {}

  /** Empty until enough of the topic has answers. The page then shows the usual list. */
  async list(categoryId: string): Promise<StudyItemDto[]> {
    const rows = await this.questions.list({ categoryId, status: QuestionStatus.LIVE }, ROWS);
    const answers = await this.answers.find(rows.map((r) => r.body));
    const groups = new Map<string, QuestionDto[]>();
    for (const row of rows) groups.set(answerKey(row.body), [...(groups.get(answerKey(row.body)) ?? []), row]);
    if (!isStudyTopic(answers.size, groups.size)) return [];
    return [...groups]
      .map(([key, asked]) => {
        const newest = asked.reduce((a, b) => ((b.askedMonth ?? '') > (a.askedMonth ?? '') ? b : a));
        const found = answers.get(key);
        return {
          question: { ...newest, timesReported: asked.reduce((n, q) => n + q.timesReported, 0) },
          companies: unique(asked.flatMap((q) => (q.company ? [q.company] : []))),
          roles: unique(asked.flatMap((q) => q.roles)),
          answer: found?.body ?? null, answerReviewed: found?.reviewed ?? false,
        };
      })
      .sort((a, b) => Number(b.answer !== null) - Number(a.answer !== null) || b.question.timesReported - a.question.timesReported || a.question.body.localeCompare(b.question.body))
      .slice(0, ITEMS);
  }
}

const unique = (links: PageLink[]) => [...new Map(links.map((l) => [l.slug, l])).values()].sort((a, b) => a.name.localeCompare(b.name));
