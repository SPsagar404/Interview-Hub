import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { RoundType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsISO8601, IsOptional, IsString, Length } from 'class-validator';

export const TRACK_STATES = ['scheduled', 'done', 'cancelled'] as const;
export const OUTCOMES = ['waiting', 'next_round', 'offer', 'rejected', 'withdrew'] as const;
const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class CreateTrackDto {
  @ApiProperty() @trim() @IsString() @Length(1, 100) companyName!: string;
  @ApiProperty() @trim() @IsString() @Length(1, 100) roleTitle!: string;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) @IsEnum(RoundType) roundType!: RoundType;
  @ApiProperty({ format: 'date-time' }) @IsISO8601({ strict: true }) scheduledAt!: string;
}

export class UpdateTrackDto extends PartialType(CreateTrackDto) {
  @ApiPropertyOptional({ enum: TRACK_STATES }) @IsOptional() @IsIn(TRACK_STATES) state?: string;
  @ApiPropertyOptional({ enum: OUTCOMES, type: String, nullable: true }) @IsOptional() @IsIn(OUTCOMES) outcome?: string | null;
}

export class TrackDto {
  @ApiProperty() id!: string;
  @ApiProperty() companyName!: string;
  @ApiProperty({ type: String, nullable: true, description: 'Set when this company has a page' }) companySlug!: string | null;
  @ApiProperty() roleTitle!: string;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) roundType!: RoundType;
  @ApiProperty({ format: 'date-time' }) scheduledAt!: string;
  @ApiProperty({ enum: TRACK_STATES }) state!: string;
  @ApiProperty({ enum: OUTCOMES, type: String, nullable: true }) outcome!: string | null;
  @ApiProperty({ description: 'A debrief was sent for this interview' }) debriefed!: boolean;
}
