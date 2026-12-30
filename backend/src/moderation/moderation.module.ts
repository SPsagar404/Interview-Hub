import { Body, Controller, Get, HttpCode, Module, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import { AdminGuard, CurrentUser } from '../auth/auth.guards';
import { QuestionsModule } from '../questions/questions.module';
import { CurationService } from './curation.service';
import {
  AddedDto, AddQuestionDto, AdminQuestionDto, AnswerDto, DecisionDto, DecisionResultDto, EditQuestionDto, HiddenQuestionDto, HideDto, ManagedPageDto, ManageQuery, MergeDto, ModerationOptionsDto, NoteDto, QueueDto, VisibilityDto,
} from './moderation.dto';
import { ModerationService } from './moderation.service';
import { VisibilityService } from './visibility.service';

@ApiTags('admin') @ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/moderation')
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('queue') @ApiOkResponse({ type: QueueDto })
  queue(@CurrentUser() user: User): Promise<QueueDto> {
    return this.moderation.queue(user);
  }

  @Get('options') @ApiOkResponse({ type: ModerationOptionsDto })
  options(): Promise<ModerationOptionsDto> {
    return this.moderation.options();
  }

  @Post(':id/decide') @HttpCode(200) @ApiOkResponse({ type: DecisionResultDto })
  decide(@CurrentUser() user: User, @Param('id') id: string, @Body() body: DecisionDto): Promise<DecisionResultDto> {
    return this.moderation.decide(id, user, body);
  }
}

@ApiTags('admin') @ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/questions')
export class AdminQuestionsController {
  constructor(
    private readonly visibility: VisibilityService,
    private readonly curation: CurationService,
  ) {}

  @Get() @ApiOkResponse({ type: ManagedPageDto })
  list(@Query() query: ManageQuery): Promise<ManagedPageDto> {
    return this.curation.list(query);
  }

  @Post() @HttpCode(200) @ApiOkResponse({ type: AddedDto })
  add(@CurrentUser() user: User, @Body() body: AddQuestionDto): Promise<AddedDto> {
    return this.curation.add(user, body);
  }

  @Get('hidden') @ApiOkResponse({ type: [HiddenQuestionDto] })
  hidden(): Promise<HiddenQuestionDto[]> {
    return this.visibility.hidden();
  }

  @Post(':id/hide') @HttpCode(200) @ApiOkResponse({ type: VisibilityDto })
  hide(@CurrentUser() user: User, @Param('id') id: string, @Body() { reason }: HideDto): Promise<VisibilityDto> {
    return this.visibility.hide(id, user, reason);
  }

  @Post(':id/restore') @HttpCode(200) @ApiOkResponse({ type: VisibilityDto })
  restore(@CurrentUser() user: User, @Param('id') id: string): Promise<VisibilityDto> {
    return this.visibility.restore(id, user);
  }

  @Get(':id') @ApiOkResponse({ type: AdminQuestionDto })
  describe(@Param('id') id: string): Promise<AdminQuestionDto> {
    return this.curation.describe(id);
  }

  @Patch(':id') @ApiOkResponse({ type: VisibilityDto })
  edit(@CurrentUser() user: User, @Param('id') id: string, @Body() body: EditQuestionDto): Promise<VisibilityDto> {
    return this.curation.edit(id, user, body);
  }

  @Put(':id/note') @ApiOkResponse({ type: VisibilityDto })
  note(@CurrentUser() user: User, @Param('id') id: string, @Body() { body }: NoteDto): Promise<VisibilityDto> {
    return this.curation.note(id, user, body);
  }

  @Put(':id/answer') @ApiOkResponse({ type: VisibilityDto })
  answer(@CurrentUser() user: User, @Param('id') id: string, @Body() { body }: AnswerDto): Promise<VisibilityDto> {
    return this.curation.answer(id, user, body);
  }

  @Post(':id/merge') @HttpCode(200) @ApiOkResponse({ type: VisibilityDto })
  merge(@CurrentUser() user: User, @Param('id') id: string, @Body() { intoId }: MergeDto): Promise<VisibilityDto> {
    return this.curation.merge(id, intoId, user);
  }
}

@Module({ imports: [QuestionsModule], controllers: [ModerationController, AdminQuestionsController], providers: [ModerationService, VisibilityService, CurationService] })
export class ModerationModule {}
