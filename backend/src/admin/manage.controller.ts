import {
  Body, ConflictException, Controller, Delete, Get, HttpCode, Injectable, NotFoundException, Param, Patch, type PipeTransform, Post, Query, UnprocessableEntityException, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Prisma, type User } from '@prisma/client';
import { DoneDto } from '../auth/auth.dto';
import { AdminGuard, CurrentUser } from '../auth/auth.guards';
import { SiteService } from '../common/site.service';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { findCompany, toSlug } from '../companies/match';
import { PrismaService } from '../prisma/prisma.service';
import { BlockDto, EntryDto, KINDS, PageQuery, PeoplePageDto, SaveEntryDto } from './manage.dto';

const PEOPLE_PAGE = 25;
const counted = { _count: { select: { questions: { where: { status: { in: PUBLIC_STATUSES } } } } } };
const countedRole = { _count: { select: { questions: { where: { question: { status: { in: PUBLIC_STATUSES } } } } } } };

@Injectable()
export class KindPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!(KINDS as readonly string[]).includes(value)) throw new NotFoundException();
    return value;
  }
}

@ApiTags('admin') @ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/catalog/:kind')
export class CatalogController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly site: SiteService,
  ) {}

  @Get() @ApiOkResponse({ type: [EntryDto] })
  async list(@Param('kind', KindPipe) kind: string): Promise<EntryDto[]> {
    if (kind === 'companies')
      return (await this.prisma.company.findMany({ orderBy: { name: 'asc' }, include: counted }))
        .map((c) => ({ id: c.id, slug: c.slug, name: c.name, group: c.sector, aliases: c.aliases, questions: c._count.questions }));
    if (kind === 'roles')
      return (await this.prisma.role.findMany({ orderBy: { title: 'asc' }, include: countedRole }))
        .map((r) => ({ id: r.id, slug: r.slug, name: r.title, group: r.family, aliases: r.titleVariants, questions: r._count.questions }));
    return (await this.prisma.category.findMany({ orderBy: { name: 'asc' }, include: counted }))
      .map((c) => ({ id: c.id, slug: c.slug, name: c.name, group: null, aliases: [], questions: c._count.questions }));
  }

  @Post() @HttpCode(200) @ApiOkResponse({ type: DoneDto })
  async create(@Param('kind', KindPipe) kind: string, @Body() { name, group, aliases = [] }: SaveEntryDto): Promise<DoneDto> {
    const slug = toSlug(name);
    if (!slug) throw new UnprocessableEntityException('Write the name in Latin letters.');
    if (kind === 'companies') await this.checkCompanyName(name);
    await this.guard(() => {
      if (kind === 'companies') return this.prisma.company.create({ data: { slug, name, sector: group || null, aliases } });
      if (kind === 'roles') return this.prisma.role.create({ data: { slug, title: name, family: group || 'Other', titleVariants: aliases } });
      return this.prisma.category.create({ data: { slug, name } });
    });
    await this.site.refresh();
    return { ok: true };
  }

  @Patch(':id') @ApiOkResponse({ type: DoneDto })
  async update(@Param('kind', KindPipe) kind: string, @Param('id') id: string, @Body() { name, group, aliases }: SaveEntryDto): Promise<DoneDto> {
    if (kind === 'companies') await this.checkCompanyName(name, id);
    await this.guard(() => {
      if (kind === 'companies') return this.prisma.company.update({ where: { id }, data: { name, aliases, ...(group !== undefined && { sector: group || null }) } });
      if (kind === 'roles') return this.prisma.role.update({ where: { id }, data: { title: name, titleVariants: aliases, ...(group && { family: group }) } });
      return this.prisma.category.update({ where: { id }, data: { name } });
    });
    await this.site.refresh();
    return { ok: true };
  }

  /** Only something no question has ever used, such as a typing mistake. The database refuses the rest. */
  @Delete(':id') @ApiOkResponse({ type: DoneDto })
  async remove(@Param('kind', KindPipe) kind: string, @Param('id') id: string): Promise<DoneDto> {
    await this.guard(() => {
      if (kind === 'companies') return this.prisma.company.delete({ where: { id } });
      if (kind === 'roles') return this.prisma.role.delete({ where: { id } });
      return this.prisma.category.delete({ where: { id } });
    });
    return { ok: true };
  }

  private async checkCompanyName(name: string, ownId?: string) {
    const found = await findCompany(this.prisma, name);
    if (found && found.id !== ownId) throw new ConflictException(`"${found.name}" already uses that name.`);
  }

  private async guard(work: () => Promise<unknown>) {
    try {
      await work();
    } catch (error) {
      const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null;
      if (code === 'P2002') throw new ConflictException('Something with that name already exists.');
      if (code === 'P2003') throw new ConflictException('Questions use this, including hidden or merged ones, so it cannot be deleted.');
      if (code === 'P2025') throw new NotFoundException('It no longer exists. Reload the page.');
      throw error;
    }
  }
}

@ApiTags('admin') @ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/people')
export class PeopleController {
  constructor(private readonly prisma: PrismaService) {}

  @Get() @ApiOkResponse({ type: PeoplePageDto })
  async list(@Query() { q, page }: PageQuery): Promise<PeoplePageDto> {
    const contains = q && { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    const where: Prisma.UserWhereInput = contains ? { OR: [{ email: contains }, { handle: contains }] } : {};
    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: PEOPLE_PAGE, skip: (page - 1) * PEOPLE_PAGE,
        select: { id: true, email: true, handle: true, createdAt: true, emailVerifiedAt: true, isAdmin: true, contributor: { select: { suspended: true } } },
      }),
    ]);
    return {
      total, pageSize: PEOPLE_PAGE,
      items: users.map((u) => ({
        id: u.id, email: u.email, handle: u.handle, joinedAt: u.createdAt.toISOString(), emailVerified: u.emailVerifiedAt !== null,
        isAdmin: u.isAdmin, blocked: u.contributor?.suspended ?? false,
      })),
    };
  }

  @Patch(':id') @ApiOkResponse({ type: DoneDto })
  async block(@CurrentUser() me: User, @Param('id') id: string, @Body() { blocked }: BlockDto): Promise<DoneDto> {
    if (id === me.id) throw new UnprocessableEntityException('You cannot block yourself.');
    if (!(await this.prisma.user.count({ where: { id } }))) throw new NotFoundException('Account not found');
    await this.prisma.contributor.upsert({ where: { userId: id }, create: { userId: id, suspended: blocked }, update: { suspended: blocked } });
    return { ok: true };
  }
}
