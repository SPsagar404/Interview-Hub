import { Body, Controller, Get, HttpCode, Module, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import { AdminGuard, CurrentUser } from '../auth/auth.guards';
import { QuestionsModule } from '../questions/questions.module';
import { DecisionDto, DecisionResultDto, HiddenQuestionDto, HideDto, ModerationOptionsDto, QueueDto, VisibilityDto } from './moderation.dto';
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
export class VisibilityController {
  constructor(private readonly visibility: VisibilityService) {}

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
}

@Module({ imports: [QuestionsModule], controllers: [ModerationController, VisibilityController], providers: [ModerationService, VisibilityService] })
export class ModerationModule {}
