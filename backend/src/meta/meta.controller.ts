import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { QuestionStatus } from '@prisma/client';
import { PublicCache } from '../common/public-cache.interceptor';
import { PUBLIC_STATUSES, THRESHOLDS } from '../common/thresholds';
import { CompaniesService } from '../companies/companies.service';
import { SAMPLE_SOURCE_URL } from '../db/sample';
import { PrismaService } from '../prisma/prisma.service';
import { QuestionsService } from '../questions/questions.service';
import { SitemapEntryDto, StatsDto, TrendingDto } from './meta.dto';

const DAY = 86_400_000;
const visible = { status: { in: PUBLIC_STATUSES } };

@ApiTags('site')
@PublicCache()
@Controller()
export class MetaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questions: QuestionsService,
    private readonly companies: CompaniesService,
  ) {}

  @Get('stats')
  @ApiOkResponse({ type: StatsDto })
  async stats(): Promise<StatsDto> {
    const week = new Date(Date.now() - 7 * DAY);
    const [questions, companies, reportedThisWeek, rounds, sample] = await Promise.all([
      this.prisma.question.count({ where: visible }),
      this.prisma.company.count({ where: { coverageScore: { gte: THRESHOLDS.company } } }),
      this.prisma.question.count({ where: { ...visible, sources: { some: { reportedAt: { gte: week } } } } }),
      this.prisma.question.groupBy({ by: ['roundType'], where: { status: QuestionStatus.LIVE }, _count: true }),
      this.prisma.questionSource.findFirst({ where: { sourceUrl: SAMPLE_SOURCE_URL }, select: { id: true } }),
    ]);
    return {
      questions, companies, reportedThisWeek, sampleData: sample !== null,
      rounds: rounds.map((r) => ({ roundType: r.roundType, count: r._count })),
    };
  }

  @Get('trending')
  @ApiOkResponse({ type: TrendingDto })
  async trending(): Promise<TrendingDto> {
    const [latest, busy, companies] = await Promise.all([
      this.prisma.questionSource.groupBy({
        by: ['questionId'], where: { question: { status: QuestionStatus.LIVE } },
        _max: { reportedAt: true }, orderBy: { _max: { reportedAt: 'desc' } }, take: 6,
      }),
      this.prisma.questionSource.findMany({
        where: { reportedAt: { gte: new Date(Date.now() - 30 * DAY) }, question: visible },
        select: { question: { select: { company: { select: { slug: true } } } } },
      }),
      this.companies.list(),
    ]);
    const questions = await this.questions.list({ id: { in: latest.map((l) => l.questionId) } }, 6);
    const order = new Map(latest.map((l, i) => [l.questionId, i]));
    const reports = new Map<string, number>();
    for (const { question } of busy) {
      const slug = question.company?.slug;
      if (slug) reports.set(slug, (reports.get(slug) ?? 0) + 1);
    }
    return {
      questions: questions.sort((a, b) => order.get(a.id)! - order.get(b.id)!),
      companies: companies
        .filter((c) => reports.has(c.slug))
        .sort((a, b) => reports.get(b.slug)! - reports.get(a.slug)!)
        .slice(0, 5),
    };
  }

  /** Every page above its threshold, and nothing else. */
  @Get('sitemap')
  @ApiOkResponse({ type: [SitemapEntryDto] })
  async sitemap(): Promise<SitemapEntryDto[]> {
    const rows = await this.prisma.question.findMany({
      where: visible,
      select: {
        id: true, createdAt: true,
        company: { select: { slug: true } }, roles: { select: { role: { select: { slug: true } } } }, category: { select: { slug: true } },
        sources: { select: { reportedAt: true }, orderBy: { reportedAt: 'desc' }, take: 1 },
      },
    });
    const groups = new Map<string, { count: number; minimum: number; last: Date }>();
    const add = (path: string, minimum: number, at: Date) => {
      const g = groups.get(path) ?? { count: 0, minimum, last: at };
      g.count++;
      if (at > g.last) g.last = at;
      groups.set(path, g);
    };
    for (const { id, createdAt, company, roles, category, sources } of rows) {
      const at = sources[0]?.reportedAt ?? createdAt;
      add(`/question/${id}`, 1, at);
      if (company) add(`/company/${company.slug}`, THRESHOLDS.company, at);
      for (const { role } of roles) {
        if (company) add(`/company/${company.slug}/${role.slug}`, THRESHOLDS.companyRole, at);
        add(`/role/${role.slug}`, THRESHOLDS.role, at);
      }
      if (category) add(`/topic/${category.slug}`, THRESHOLDS.topic, at);
    }
    return [...groups]
      .filter(([, g]) => g.count >= g.minimum)
      .map(([path, g]) => ({ path, lastModified: g.last.toISOString() }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }
}
