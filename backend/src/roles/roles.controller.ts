import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PublicCache } from '../common/public-cache.interceptor';
import { PUBLIC_STATUSES, THRESHOLDS } from '../common/thresholds';
import { PrismaService } from '../prisma/prisma.service';
import { CoverageService } from '../questions/coverage.service';
import { CategoryDto, CategorySummaryDto, RoleDto, RoleSummaryDto } from './roles.dto';

const counted = { _count: { select: { questions: { where: { status: { in: PUBLIC_STATUSES } } } } } };
const countedRole = { _count: { select: { questions: { where: { question: { status: { in: PUBLIC_STATUSES } } } } } } };

@ApiTags('roles and categories')
@PublicCache()
@Controller()
export class RolesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly coverage: CoverageService,
  ) {}

  @Get('roles')
  @ApiOkResponse({ type: [RoleSummaryDto] })
  async roles(): Promise<RoleSummaryDto[]> {
    const roles = await this.prisma.role.findMany({ include: countedRole, orderBy: { title: 'asc' } });
    return roles
      .map((r) => ({ slug: r.slug, name: r.title, family: r.family, questionCount: r._count.questions }))
      .filter((r) => r.questionCount >= THRESHOLDS.role);
  }

  @Get('roles/:slug')
  @ApiOkResponse({ type: RoleDto })
  async role(@Param('slug') slug: string): Promise<RoleDto> {
    const role = await this.prisma.role.findUnique({ where: { slug } });
    if (!role) throw new NotFoundException('Role not found');
    const coverage = await this.coverage.describe({ roles: { some: { roleId: role.id } } }, THRESHOLDS.role);
    return { slug, name: role.title, family: role.family, titleVariants: role.titleVariants, ...coverage };
  }

  @Get('categories')
  @ApiOkResponse({ type: [CategorySummaryDto] })
  async categories(): Promise<CategorySummaryDto[]> {
    const categories = await this.prisma.category.findMany({ include: counted, orderBy: { name: 'asc' } });
    return categories
      .map((c) => ({ slug: c.slug, name: c.name, questionCount: c._count.questions }))
      .filter((c) => c.questionCount >= THRESHOLDS.topic);
  }

  @Get('categories/:slug')
  @ApiOkResponse({ type: CategoryDto })
  async category(@Param('slug') slug: string): Promise<CategoryDto> {
    const category = await this.prisma.category.findUnique({ where: { slug } });
    if (!category) throw new NotFoundException('Category not found');
    return { slug, name: category.name, ...(await this.coverage.describe({ categoryId: category.id }, THRESHOLDS.topic)) };
  }
}
