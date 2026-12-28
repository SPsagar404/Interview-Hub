import { ApiProperty } from '@nestjs/swagger';
import { CompanySummaryDto } from '../companies/companies.dto';
import { RoundCount } from '../questions/coverage.dto';
import { QuestionDto } from '../questions/questions.dto';

export class StatsDto {
  @ApiProperty() questions!: number;
  @ApiProperty({ description: 'Companies with a page' }) companies!: number;
  @ApiProperty() reportedThisWeek!: number;
  @ApiProperty({ type: [RoundCount] }) rounds!: RoundCount[];
  @ApiProperty({ description: 'True when seeded sample rows are present: show the banner' }) sampleData!: boolean;
}

export class TrendingDto {
  @ApiProperty({ type: [QuestionDto], description: 'Most recently reported' }) questions!: QuestionDto[];
  @ApiProperty({ type: [CompanySummaryDto], description: 'Most reports in the last 30 days' }) companies!: CompanySummaryDto[];
}

export class SitemapEntryDto {
  @ApiProperty() path!: string;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) lastModified!: string | null;
}
