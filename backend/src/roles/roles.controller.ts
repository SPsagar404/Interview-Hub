import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PublicCache } from '../common/public-cache.interceptor';
import { PUBLIC_STATUSES, THRESHOLDS } from '../common/thresholds';
import { PrismaService } from '../prisma/prisma.service';
import { answerKey, AnswersService } from '../questions/answers.service';
import { CoverageService } from '../questions/coverage.service';
import { isStudyTopic, StudyService } from '../questions/study.service';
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
    private readonly study: StudyService,
    private readonly answers: AnswersService,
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
    const live = await this.prisma.question.findMany({ where: { status: 'LIVE', categoryId: { not: null } }, select: { body: true, categoryId: true } });
    const answers = await this.answers.find(live.map((q) => q.body));
    return categories
      .filter((c) => c._count.questions >= THRESHOLDS.topic)
      .map((c) => {
        const keys = [...new Set(live.filter((q) => q.categoryId === c.id).map((q) => answerKey(q.body)))];
        const answered = keys.filter((k) => answers.has(k)).length;
        return { slug: c.slug, name: c.name, questionCount: c._count.questions, answered, isStudy: isStudyTopic(answered, keys.length) };
      });
  }

  @Get('categories/:slug')
  @ApiOkResponse({ type: CategoryDto })
  async category(@Param('slug') slug: string): Promise<CategoryDto> {
    const category = await this.prisma.category.findUnique({ where: { slug } });
    if (!category) throw new NotFoundException('Category not found');
    const coverage = await this.coverage.describe({ categoryId: category.id }, THRESHOLDS.topic);
    return { slug, name: category.name, ...coverage, study: await this.study.list(category.id) };
  }
}
