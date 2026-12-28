import { ApiProperty } from '@nestjs/swagger';

export class WeekDto {
  @ApiProperty({ description: 'First day, YYYY-MM-DD' }) from!: string;
  @ApiProperty() debriefs!: number;
}
export class NearlyDto {
  @ApiProperty() name!: string;
  @ApiProperty() questions!: number;
}

/** Counts only. Nothing here is about one person. */
export class AnalyticsDto {
  @ApiProperty() live!: number;
  @ApiProperty() archived!: number;
  @ApiProperty() hidden!: number;
  @ApiProperty() verified!: number;
  @ApiProperty() waiting!: number;
  @ApiProperty({ description: 'Waiting longer than 48 hours' }) overdue!: number;
  @ApiProperty() accepted30!: number;
  @ApiProperty() rejected30!: number;
  @ApiProperty({ type: Number, nullable: true, description: 'Median hours to a decision, last 30 days' }) medianHours!: number | null;
  @ApiProperty() accounts!: number;
  @ApiProperty() newAccounts30!: number;
  @ApiProperty() trackedInterviews!: number;
  @ApiProperty() saves!: number;
  @ApiProperty({ type: [WeekDto], description: 'Last 12 weeks, oldest first' }) weeks!: WeekDto[];
  @ApiProperty({ description: 'Questions a company needs before it has a page' }) companyMinimum!: number;
  @ApiProperty({ type: [NearlyDto], description: 'Companies one or two questions short of a page' }) nearly!: NearlyDto[];
}
