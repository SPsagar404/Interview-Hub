import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, QuestionStatus } from '@prisma/client';
import { PUBLIC_STATUSES, THRESHOLDS } from '../common/thresholds';
import { PrismaService } from '../prisma/prisma.service';
import type { QuestionDetailDto, QuestionDto, QuestionPageDto, QuestionQuery } from './questions.dto';

// An explicit select: a new column stays private until someone adds it here.
const SELECT = {
  id: true, body: true, roundType: true, askedMonth: true, askedMonthPrecision: true, verificationTier: true,
  timesReported: true, aiPolicy: true, status: true, difficulty: true,
  company: { select: { slug: true, name: true, coverageScore: true } },
  role: { select: { id: true, slug: true, title: true } },
  category: { select: { id: true, slug: true, name: true } },
} satisfies Prisma.QuestionSelect;
type Row = Prisma.QuestionGetPayload<{ select: typeof SELECT }>;

export const FRESHEST_FIRST: Prisma.QuestionOrderByWithRelationInput[] = [
  { freshnessScore: 'desc' }, { timesReported: 'desc' }, { id: 'asc' },
];

export const toMonth = (d: Date | null) => d?.toISOString().slice(0, 7) ?? null;

@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: QuestionQuery): Promise<QuestionPageDto> {
    const { company, role, category, round, tier, since, q, page, pageSize } = query;
    const text = (contains: string) => ({ contains, mode: 'insensitive' as const });
    const where: Prisma.QuestionWhereInput = {
      status: query.archived === 'true' ? QuestionStatus.ARCHIVED : QuestionStatus.LIVE,
      ...(company && { company: { slug: company } }),
      ...(role && { role: { slug: role } }),
      ...(category && { category: { slug: category } }),
      ...(round && { roundType: round }),
      ...(tier && { verificationTier: tier }),
      ...(since && { askedMonth: { gte: new Date(`${since}-01T00:00:00Z`) } }),
      // Every word must match something, so "PhonePe design" narrows and does not widen.
      ...(q && {
        AND: q.split(/\s+/).slice(0, 8).map((word) => ({
          OR: [
            { body: text(word.replace(/[\\%_]/g, '\\$&')) },
            { company: { name: text(word.replace(/[\\%_]/g, '\\$&')) } },
            { company: { aliases: { has: word } } },
            { role: { title: text(word.replace(/[\\%_]/g, '\\$&')) } },
            { category: { name: text(word.replace(/[\\%_]/g, '\\$&')) } },
          ],
        })),
      }),
    };
    const [total, items] = await Promise.all([
      this.prisma.question.count({ where }),
      this.list(where, pageSize, (page - 1) * pageSize),
    ]);
    return { items, total, page, pageSize };
  }

  async list(
    where: Prisma.QuestionWhereInput,
    take: number,
    skip = 0,
    orderBy: Prisma.QuestionOrderByWithRelationInput[] = FRESHEST_FIRST,
  ): Promise<QuestionDto[]> {
    const [rows, pages] = await Promise.all([
      this.prisma.question.findMany({ where, select: SELECT, orderBy, take, skip }),
      this.pageIds(),
    ]);
    return rows.map((row) => this.toDto(row, pages));
  }

  async get(id: string): Promise<QuestionDetailDto> {
    const [row, pages] = await Promise.all([
      this.prisma.question.findFirst({
        where: { id, status: { in: PUBLIC_STATUSES } },
        select: {
          ...SELECT,
          approachNote: { select: { body: true } },
          sources: { select: { reportedAt: true }, orderBy: { reportedAt: 'desc' }, take: 1 },
        },
      }),
      this.pageIds(),
    ]);
    if (!row) {
      const merged = await this.prisma.question.findUnique({ where: { id }, select: { mergedIntoId: true } });
      if (merged?.mergedIntoId) return this.get(merged.mergedIntoId);
      throw new NotFoundException('Question not found');
    }
    return {
      ...this.toDto(row, pages),
      approachNote: row.approachNote?.body ?? null,
      lastReportedAt: row.sources[0]?.reportedAt.toISOString() ?? null,
    };
  }

  /** Roles and categories with enough questions to have a page. */
  async pageIds(): Promise<Set<string>> {
    const where = { status: { in: PUBLIC_STATUSES } };
    const [roles, categories] = await Promise.all([
      this.prisma.question.groupBy({ by: ['roleId'], where, _count: true }),
      this.prisma.question.groupBy({ by: ['categoryId'], where, _count: true }),
    ]);
    return new Set([
      ...roles.filter((r) => r.roleId && r._count >= THRESHOLDS.role).map((r) => r.roleId!),
      ...categories.filter((c) => c.categoryId && c._count >= THRESHOLDS.topic).map((c) => c.categoryId!),
    ]);
  }

  private toDto({ status, askedMonth, company, role, category, ...row }: Row, pages: Set<string>): QuestionDto {
    return {
      id: row.id,
      body: row.body,
      roundType: row.roundType,
      askedMonth: toMonth(askedMonth),
      askedMonthPrecision: row.askedMonthPrecision,
      verificationTier: row.verificationTier,
      timesReported: row.timesReported,
      aiPolicy: row.aiPolicy,
      difficulty: row.difficulty,
      archived: status === QuestionStatus.ARCHIVED,
      company: company && { slug: company.slug, name: company.name, hasPage: company.coverageScore >= THRESHOLDS.company },
      role: role && { slug: role.slug, name: role.title, hasPage: pages.has(role.id) },
      category: category && { slug: category.slug, name: category.name, hasPage: pages.has(category.id) },
    };
  }
}
