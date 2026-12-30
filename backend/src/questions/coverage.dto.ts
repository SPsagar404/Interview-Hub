import { ApiProperty } from '@nestjs/swagger';
import { RoundType } from '@prisma/client';
import { PageLink, QuestionDto } from './questions.dto';

export class RoundCount {
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) roundType!: RoundType;
  @ApiProperty() count!: number;
}

export class SlugCount {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty() count!: number;
  @ApiProperty({ description: 'False when the page would be a 404' }) hasPage!: boolean;
}

export class MonthCount {
  @ApiProperty({ description: 'YYYY-MM' }) month!: string;
  @ApiProperty() reports!: number;
}

export class StudyItemDto {
  @ApiProperty({ type: QuestionDto, description: 'The latest report of this wording, with the reports of every company added up' }) question!: QuestionDto;
  @ApiProperty({ type: [PageLink], description: 'Every company that asked it' }) companies!: PageLink[];
  @ApiProperty({ type: [PageLink] }) roles!: PageLink[];
  @ApiProperty({ type: String, nullable: true }) answer!: string | null;
  @ApiProperty({ description: 'A person has checked the answer' }) answerReviewed!: boolean;
}

export class CoverageDto {
  @ApiProperty() liveCount!: number;
  @ApiProperty() archivedCount!: number;
  @ApiProperty() reportCount!: number;
  @ApiProperty({ type: String, nullable: true, description: 'YYYY-MM' }) lastAskedMonth!: string | null;
  @ApiProperty({ type: [RoundCount] }) rounds!: RoundCount[];
  @ApiProperty({ type: [SlugCount] }) topics!: SlugCount[];
  @ApiProperty({ type: [SlugCount] }) roles!: SlugCount[];
  @ApiProperty({ type: [SlugCount] }) companies!: SlugCount[];
  @ApiProperty({ type: [MonthCount], description: 'The last 18 months, oldest first, gaps filled with 0' }) months!: MonthCount[];
  @ApiProperty({ type: [QuestionDto], description: 'Freshest first, at most 50' }) questions!: QuestionDto[];
  @ApiProperty({ type: [QuestionDto], description: 'Archived by age, at most 50' }) archived!: QuestionDto[];
}
