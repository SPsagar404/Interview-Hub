import { Body, Controller, Get, HttpCode, Module, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import { AdminGuard, CurrentUser } from '../auth/auth.guards';
import { QuestionsModule } from '../questions/questions.module';
import { DecisionDto, DecisionResultDto, ModerationOptionsDto, QueueDto } from './moderation.dto';
import { ModerationService } from './moderation.service';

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

@Module({ imports: [QuestionsModule], controllers: [ModerationController], providers: [ModerationService] })
export class ModerationModule {}
