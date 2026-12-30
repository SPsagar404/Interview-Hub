import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, QuestionStatus } from '@prisma/client';
import { PUBLIC_STATUSES, THRESHOLDS } from '../common/thresholds';
import { monthStart } from '../db/freshness';
import { PrismaService } from '../prisma/prisma.service';
import type { CoverageDto, SlugCount } from './coverage.dto';
import { QuestionsService, toMonth } from './questions.service';

const PAGE_LIMIT = 50;

/** Everything a company, role or topic page needs. Refuses to describe a page below its threshold. */
@Injectable()
export class CoverageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questions: QuestionsService,
  ) {}

  async describe(scope: Prisma.QuestionWhereInput, minimum: number, now = new Date()): Promise<CoverageDto> {
    const where = { ...scope, status: { in: PUBLIC_STATUSES } };
    const rows = await this.prisma.question.findMany({
      where,
      select: {
        status: true, roundType: true, askedMonth: true, timesReported: true,
        company: { select: { slug: true, name: true, coverageScore: true } },
        roles: { select: { role: { select: { id: true, slug: true, title: true } } } },
        category: { select: { id: true, slug: true, name: true } },
      },
    });
    if (rows.length < minimum) throw new NotFoundException('Not enough coverage for a page');

    const [pages, questions, archived] = await Promise.all([
      this.questions.pageIds(),
      this.questions.list({ ...scope, status: QuestionStatus.LIVE }, PAGE_LIMIT),
      this.questions.list({ ...scope, status: QuestionStatus.ARCHIVED }, PAGE_LIMIT),
    ]);

    const rounds = new Map<(typeof rows)[number]['roundType'], number>();
    const months = new Map<string, number>();
    for (let i = 17; i >= 0; i--) months.set(toMonth(monthStart(now, i))!, 0);
    let last: Date | null = null;
    for (const r of rows) {
      rounds.set(r.roundType, (rounds.get(r.roundType) ?? 0) + 1);
      if (r.askedMonth && (!last || r.askedMonth > last)) last = r.askedMonth;
      const month = toMonth(r.askedMonth);
      if (month && months.has(month)) months.set(month, months.get(month)! + r.timesReported);
    }

    // On a company page a role links to the company + role page. Elsewhere it links to the role page.
    const oneCompany = Boolean(scope.companyId);
    return {
      liveCount: rows.filter((r) => r.status === QuestionStatus.LIVE).length,
      archivedCount: rows.filter((r) => r.status === QuestionStatus.ARCHIVED).length,
      reportCount: rows.reduce((sum, r) => sum + r.timesReported, 0),
      lastAskedMonth: toMonth(last),
      rounds: [...rounds].map(([roundType, count]) => ({ roundType, count })).sort((a, b) => b.count - a.count),
      topics: tally(rows.map((r) => r.category), (c) => c.name, (c) => pages.has(c.id)),
      roles: tally(rows.flatMap((r) => r.roles.map((x) => x.role)), (r) => r.title, (r, n) => (oneCompany ? n >= THRESHOLDS.companyRole : pages.has(r.id))),
      companies: tally(rows.map((r) => r.company), (c) => c.name, (c) => c.coverageScore >= THRESHOLDS.company),
      months: [...months].map(([month, reports]) => ({ month, reports })),
      questions,
      archived,
    };
  }
}

function tally<T extends { slug: string }>(
  items: (T | null)[], name: (item: T) => string, hasPage: (item: T, count: number) => boolean,
): SlugCount[] {
  const groups = new Map<string, { item: T; count: number }>();
  for (const item of items) {
    if (!item) continue;
    const group = groups.get(item.slug) ?? { item, count: 0 };
    group.count++;
    groups.set(item.slug, group);
  }
  return [...groups.values()]
    .map(({ item, count }) => ({ slug: item.slug, name: name(item), count, hasPage: hasPage(item, count) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
