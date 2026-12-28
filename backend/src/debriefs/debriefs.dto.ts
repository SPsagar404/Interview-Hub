import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AiPolicy, RoundType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { QuestionDto } from '../questions/questions.dto';

export const DEBRIEF_STATES = ['pending', 'accepted', 'rejected'] as const;
const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : v);
const trim = () => Transform(({ value }) => (Array.isArray(value) ? value.map(clean) : clean(value)));

export class CreateDebriefDto {
  @ApiProperty() @trim() @IsString() @Length(1, 100) companyName!: string;
  @ApiProperty() @trim() @IsString() @Length(1, 100) roleTitle!: string;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) @IsEnum(RoundType) roundType!: RoundType;
  @ApiProperty({ description: 'YYYY-MM' }) @Matches(/^20\d\d-(0[1-9]|1[0-2])$/, { message: 'Choose the month of the interview.' }) askedMonth!: string;
  @ApiProperty({ type: [String], minItems: 1, maxItems: 10, description: 'One entry per question. Published exactly as written' })
  @trim() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(10) @IsString({ each: true })
  @Length(15, 1000, { each: true, message: 'Write each question in 15 to 1000 characters.' }) questions!: string[];
  @ApiPropertyOptional({ description: 'Anything else about the round. Only moderators read it' }) @IsOptional() @trim() @IsString() @MaxLength(5000) notes?: string;
  @ApiProperty({ enum: AiPolicy, enumName: 'AiPolicy' }) @IsEnum(AiPolicy) aiPolicy!: AiPolicy;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(5) @Max(20_160) durationMin?: number;
  @ApiPropertyOptional({ description: 'The tracked interview this is about' }) @IsOptional() @IsString() @MaxLength(40) trackId?: string;
}

/** The sender's own view of a debrief. */
export class MyDebriefDto {
  @ApiProperty() id!: string;
  @ApiProperty() companyName!: string;
  @ApiProperty() roleTitle!: string;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) roundType!: RoundType;
  @ApiProperty({ description: 'YYYY-MM' }) askedMonth!: string;
  @ApiProperty({ enum: DEBRIEF_STATES }) state!: string;
  @ApiProperty({ type: String, nullable: true }) rejectReason!: string | null;
  @ApiProperty({ format: 'date-time' }) submittedAt!: string;
  @ApiProperty() questionCount!: number;
  @ApiProperty({ type: [QuestionDto], description: 'Questions published from it' }) published!: QuestionDto[];
}
