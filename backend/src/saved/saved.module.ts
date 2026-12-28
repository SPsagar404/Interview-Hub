import { Body, Controller, Delete, Get, HttpCode, Module, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import { IsString, Length } from 'class-validator';
import { DoneDto } from '../auth/auth.dto';
import { CurrentUser, SignedInGuard } from '../auth/auth.guards';
import { PUBLIC_STATUSES } from '../common/thresholds';
import { PrismaService } from '../prisma/prisma.service';
import { QuestionDto } from '../questions/questions.dto';
import { QuestionsModule } from '../questions/questions.module';
import { QuestionsService } from '../questions/questions.service';

export class SaveDto {
  @ApiProperty() @IsString() @Length(1, 40) questionId!: string;
}

@ApiTags('saved') @ApiBearerAuth()
@UseGuards(SignedInGuard)
@Controller('saved')
export class SavedController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questions: QuestionsService,
  ) {}

  @Get()
  @ApiOkResponse({ type: [QuestionDto], description: 'Newest save first, at most 500' })
  async list(@CurrentUser() user: User): Promise<QuestionDto[]> {
    const saved = await this.prisma.savedQuestion.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 500 });
    const order = new Map(saved.map((s, i) => [s.questionId, i]));
    const items = await this.questions.list({ id: { in: [...order.keys()] }, status: { in: PUBLIC_STATUSES } }, 500);
    return items.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  }

  @Post() @HttpCode(200)
  @ApiOkResponse({ type: DoneDto })
  async save(@CurrentUser() user: User, @Body() { questionId }: SaveDto): Promise<DoneDto> {
    const question = await this.prisma.question.findFirst({ where: { id: questionId, status: { in: PUBLIC_STATUSES } }, select: { id: true } });
    if (!question) throw new NotFoundException('Question not found');
    await this.prisma.savedQuestion.createMany({ data: { userId: user.id, questionId }, skipDuplicates: true });
    return { ok: true };
  }

  @Delete(':questionId')
  @ApiOkResponse({ type: DoneDto })
  async remove(@CurrentUser() user: User, @Param('questionId') questionId: string): Promise<DoneDto> {
    await this.prisma.savedQuestion.deleteMany({ where: { userId: user.id, questionId } });
    return { ok: true };
  }
}

@Module({ imports: [QuestionsModule], controllers: [SavedController] })
export class SavedModule {}
