import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PublicCache } from '../common/public-cache.interceptor';
import { QuestionDetailDto, QuestionPageDto, QuestionQuery } from './questions.dto';
import { QuestionsService } from './questions.service';

@ApiTags('questions')
@PublicCache()
@Controller('questions')
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  @ApiOkResponse({ type: QuestionPageDto })
  search(@Query() query: QuestionQuery): Promise<QuestionPageDto> {
    return this.questions.search(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: QuestionDetailDto, description: 'If the question was merged, this is the one that replaced it, under its own id' })
  get(@Param('id') id: string): Promise<QuestionDetailDto> {
    return this.questions.get(id);
  }
}
