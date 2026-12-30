import { Injectable, NotFoundException } from '@nestjs/common';
import { PUBLIC_STATUSES, THRESHOLDS } from '../common/thresholds';
import { PrismaService } from '../prisma/prisma.service';
import { CoverageService } from '../questions/coverage.service';
import { toMonth } from '../questions/questions.service';
import type { CompanyDto, CompanyRoleDto, CompanySummaryDto } from './companies.dto';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly coverage: CoverageService,
  ) {}

  async list(): Promise<CompanySummaryDto[]> {
    const [companies, asked] = await Promise.all([
      this.prisma.company.findMany({
        where: { coverageScore: { gte: THRESHOLDS.company } },
        orderBy: [{ coverageScore: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.question.groupBy({ by: ['companyId'], where: { status: { in: PUBLIC_STATUSES } }, _max: { askedMonth: true } }),
    ]);
    const last = new Map(asked.map((a) => [a.companyId, a._max.askedMonth]));
    return companies.map((c) => ({
      slug: c.slug, name: c.name, sector: c.sector, questionCount: c.coverageScore,
      lastAskedMonth: toMonth(last.get(c.id) ?? null),
    }));
  }

  async get(slug: string): Promise<CompanyDto> {
    const { id, name, sector } = await this.find(slug);
    const [coverage, debriefs] = await Promise.all([
      this.coverage.describe({ companyId: id }, THRESHOLDS.company),
      this.prisma.debrief.findMany({
        where: { companyName: { equals: name, mode: 'insensitive' }, state: 'accepted', durationMin: { not: null } },
        select: { durationMin: true }, orderBy: { durationMin: 'asc' },
      }),
    ]);
    return { slug, name, sector, medianDurationMin: debriefs[debriefs.length >> 1]?.durationMin ?? null, ...coverage };
  }

  async getRole(slug: string, roleSlug: string): Promise<CompanyRoleDto> {
    const [company, role] = await Promise.all([this.find(slug), this.prisma.role.findUnique({ where: { slug: roleSlug } })]);
    if (!role) throw new NotFoundException('Role not found');
    const coverage = await this.coverage.describe({ companyId: company.id, roles: { some: { roleId: role.id } } }, THRESHOLDS.companyRole);
    return { companySlug: slug, companyName: company.name, roleSlug, roleTitle: role.title, ...coverage };
  }

  private async find(slug: string) {
    const company = await this.prisma.company.findUnique({ where: { slug } });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }
}
