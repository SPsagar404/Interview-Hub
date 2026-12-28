import { Body, Controller, Get, HttpException, HttpStatus, Module, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { InterviewTrack, User } from '@prisma/client';
import { CurrentUser, SignedInGuard } from '../auth/auth.guards';
import { THRESHOLDS } from '../common/thresholds';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTrackDto, TrackDto, UpdateTrackDto } from './tracks.dto';

const MAX_TRACKS = 500;

@ApiTags('tracks') @ApiBearerAuth()
@UseGuards(SignedInGuard)
@Controller('tracks')
export class TracksController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ type: [TrackDto] })
  async list(@CurrentUser() user: User): Promise<TrackDto[]> {
    return this.toDtos(await this.prisma.interviewTrack.findMany({ where: { userId: user.id }, orderBy: { scheduledAt: 'asc' } }));
  }

  @Post()
  @ApiCreatedResponse({ type: TrackDto })
  async create(@CurrentUser() user: User, @Body() body: CreateTrackDto): Promise<TrackDto> {
    if ((await this.prisma.interviewTrack.count({ where: { userId: user.id } })) >= MAX_TRACKS)
      throw new HttpException('You have reached the limit of 500 interviews.', HttpStatus.UNPROCESSABLE_ENTITY);
    const track = await this.prisma.interviewTrack.create({
      data: { ...body, scheduledAt: new Date(body.scheduledAt), userId: user.id, companyId: await this.companyId(body.companyName) },
    });
    return (await this.toDtos([track]))[0]!;
  }

  @Patch(':id')
  @ApiOkResponse({ type: TrackDto })
  async update(@CurrentUser() user: User, @Param('id') id: string, @Body() body: UpdateTrackDto): Promise<TrackDto> {
    // Only the outcome can be emptied. A null anywhere else means "no change".
    const { outcome, ...rest } = body;
    const changes = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null && v !== undefined));
    // The owner is part of the lookup: someone else's id looks the same as one that does not exist.
    const { count } = await this.prisma.interviewTrack.updateMany({
      where: { id, userId: user.id },
      data: {
        ...changes,
        ...(outcome !== undefined && { outcome }),
        ...(body.scheduledAt && { scheduledAt: new Date(body.scheduledAt) }),
        ...(body.companyName && { companyId: await this.companyId(body.companyName) }),
      },
    });
    if (!count) throw new NotFoundException('Interview not found');
    return (await this.toDtos([await this.prisma.interviewTrack.findUniqueOrThrow({ where: { id } })]))[0]!;
  }

  private async companyId(name: string): Promise<string | null> {
    const company = await this.prisma.company.findFirst({ where: { OR: [{ name: { equals: name, mode: 'insensitive' } }, { aliases: { has: name } }] } });
    return company?.id ?? null;
  }

  private async toDtos(tracks: InterviewTrack[]): Promise<TrackDto[]> {
    const ids = tracks.flatMap((t) => t.companyId ?? []);
    const companies = await this.prisma.company.findMany({ where: { id: { in: ids }, coverageScore: { gte: THRESHOLDS.company } }, select: { id: true, slug: true } });
    const slugs = new Map(companies.map((c) => [c.id, c.slug]));
    return tracks.map((t) => ({
      id: t.id, companyName: t.companyName, companySlug: slugs.get(t.companyId ?? '') ?? null, roleTitle: t.roleTitle,
      roundType: t.roundType, scheduledAt: t.scheduledAt.toISOString(), state: t.state, outcome: t.outcome,
    }));
  }
}

@Module({ controllers: [TracksController] })
export class TracksModule {}
