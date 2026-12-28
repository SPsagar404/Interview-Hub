import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { QuestionDetailDto, QuestionPageDto, QuestionQuery } from './questions.dto';
import { QuestionsService } from './questions.service';

@ApiTags('questions')
@Controller('questions')
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  @ApiOkResponse({ type: QuestionPageDto })
  search(@Query() query: QuestionQuery): Promise<QuestionPageDto> {
    return this.questions.search(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: QuestionDetailDto })
  get(@Param('id') id: string): Promise<QuestionDetailDto> {
    return this.questions.get(id);
  }
}
