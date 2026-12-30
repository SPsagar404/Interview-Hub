import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AiPolicy, RoundType, VerificationTier } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

const SLUG = /^[a-z0-9-]{1,80}$/;

export class QuestionQuery {
  @ApiPropertyOptional() @IsOptional() @Matches(SLUG) company?: string;
  @ApiPropertyOptional() @IsOptional() @Matches(SLUG) role?: string;
  @ApiPropertyOptional() @IsOptional() @Matches(SLUG) category?: string;

  @ApiPropertyOptional({ enum: RoundType, enumName: 'RoundType' })
  @IsOptional() @IsEnum(RoundType) round?: RoundType;

  @ApiPropertyOptional({ enum: VerificationTier, enumName: 'VerificationTier' })
  @IsOptional() @IsEnum(VerificationTier) tier?: VerificationTier;

  @ApiPropertyOptional({ description: 'Asked in this month or later, as YYYY-MM' })
  @IsOptional() @Matches(/^20\d\d-(0[1-9]|1[0-2])$/, { message: 'since must be YYYY-MM' }) since?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) q?: string;

  @ApiPropertyOptional({ enum: ['true', 'false'], description: 'true returns archived questions instead of live ones' })
  @IsOptional() @Matches(/^(true|false)$/) archived?: string;

  @ApiPropertyOptional({ type: Number, default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500) page: number = 1;

  @ApiPropertyOptional({ type: Number, default: 20, maximum: 50 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) pageSize: number = 20;
}

export class PageLink {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: 'False when the page is below its threshold and would be a 404' })
  hasPage!: boolean;
}

export class QuestionDto {
  @ApiProperty() id!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) roundType!: RoundType;
  @ApiProperty({ type: String, nullable: true, description: 'YYYY-MM' }) askedMonth!: string | null;
  @ApiProperty({ enum: ['exact', 'approx'] }) askedMonthPrecision!: string;
  @ApiProperty({ enum: VerificationTier, enumName: 'VerificationTier' }) verificationTier!: VerificationTier;
  @ApiProperty() timesReported!: number;
  @ApiProperty({ enum: AiPolicy, enumName: 'AiPolicy' }) aiPolicy!: AiPolicy;
  @ApiProperty() archived!: boolean;
  @ApiProperty({ type: String, nullable: true }) difficulty!: string | null;
  @ApiProperty({ type: PageLink, nullable: true }) company!: PageLink | null;
  @ApiProperty({ type: [PageLink], description: 'Every role it is asked for' }) roles!: PageLink[];
  @ApiProperty({ type: PageLink, nullable: true }) category!: PageLink | null;
}

export class QuestionDetailDto extends QuestionDto {
  @ApiProperty({ type: String, nullable: true }) approachNote!: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Full answer: paragraphs, "- " lists, **bold**, `code` and fenced code' }) answer!: string | null;
  @ApiProperty({ description: 'A person has checked the answer' }) answerReviewed!: boolean;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) lastReportedAt!: string | null;
}

export class QuestionPageDto {
  @ApiProperty({ type: [QuestionDto] }) items!: QuestionDto[];
  @ApiProperty({ type: [PageLink], description: 'Roles that the search words name, such as "sde"' }) matchedRoles!: PageLink[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}
