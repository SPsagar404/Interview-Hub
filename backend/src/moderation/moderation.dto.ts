import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuestionDto } from '../questions/questions.dto';
import { AiPolicy, RoundType, VerificationTier } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const accepting = () => ValidateIf((d: DecisionDto) => d.decision === 'accept');

export class QueuedQuestionDto {
  @ApiProperty() index!: number;
  @ApiProperty() body!: string;
  @ApiProperty({ description: 'This company already has this question, so accepting adds a report to it' }) known!: boolean;
}

/** What a moderator sees. It says how reliable the sender has been, never who they are. */
export class QueuedDebriefDto {
  @ApiProperty() id!: string;
  @ApiProperty() companyName!: string;
  @ApiProperty({ type: String, nullable: true, description: 'The company this name matches, if we know it' }) companyMatch!: string | null;
  @ApiProperty() roleTitle!: string;
  @ApiProperty({ type: String, nullable: true, description: 'Suggested role' }) roleId!: string | null;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) roundType!: RoundType;
  @ApiProperty({ description: 'YYYY-MM' }) askedMonth!: string;
  @ApiProperty({ enum: AiPolicy, enumName: 'AiPolicy' }) aiPolicy!: AiPolicy;
  @ApiProperty({ type: Number, nullable: true }) durationMin!: number | null;
  @ApiProperty() notes!: string;
  @ApiProperty({ type: [QueuedQuestionDto] }) questions!: QueuedQuestionDto[];
  @ApiProperty({ format: 'date-time' }) submittedAt!: string;
  @ApiProperty({ format: 'date-time', description: 'When a decision is due' }) dueAt!: string;
  @ApiProperty() senderAccepted!: number;
  @ApiProperty() senderRejected!: number;
  @ApiProperty({ description: 'The moderator sent this one' }) own!: boolean;
}
export class QueueDto {
  @ApiProperty() total!: number;
  @ApiProperty({ type: [QueuedDebriefDto], description: 'Oldest first' }) items!: QueuedDebriefDto[];
}

export class OptionDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}
export class ModerationOptionsDto {
  @ApiProperty({ type: [String] }) companies!: string[];
  @ApiProperty({ type: [OptionDto] }) roles!: OptionDto[];
  @ApiProperty({ type: [OptionDto] }) categories!: OptionDto[];
}

/** Points at a question by its place in the debrief. There is no text field, so the wording cannot be changed here. */
export class PublishDto {
  @ApiProperty() @IsInt() @Min(0) @Max(9) index!: number;
  @ApiPropertyOptional({ type: String, nullable: true }) @IsOptional() @IsString() @MaxLength(40) categoryId?: string | null;
}
export class DecisionDto {
  @ApiProperty({ enum: ['accept', 'reject'] }) @IsIn(['accept', 'reject']) decision!: 'accept' | 'reject';
  @ApiPropertyOptional({ description: 'Required to reject. The sender sees it' })
  @ValidateIf((d: DecisionDto) => d.decision === 'reject') @trim() @IsString() @Length(5, 500, { message: 'Give the sender a reason, in 5 to 500 characters.' }) reason?: string;
  @ApiPropertyOptional() @accepting() @trim() @IsString() @Length(1, 100) companyName?: string;
  @ApiPropertyOptional({ description: 'Confirms that a company we do not know yet should be added' }) @IsOptional() @IsBoolean() createCompany?: boolean;
  @ApiPropertyOptional({ type: String, nullable: true }) @IsOptional() @IsString() @MaxLength(40) roleId?: string | null;
  @ApiPropertyOptional({ enum: RoundType, enumName: 'RoundType' }) @accepting() @IsEnum(RoundType) roundType?: RoundType;
  @ApiPropertyOptional({ enum: VerificationTier, enumName: 'VerificationTier' }) @accepting() @IsEnum(VerificationTier) tier?: VerificationTier;
  @ApiPropertyOptional({ description: 'Required for VERIFIED: the moderator saw proof of the interview and deleted it' }) @IsOptional() @IsBoolean() proofSeen?: boolean;
  @ApiPropertyOptional({ type: [PublishDto] })
  @accepting() @IsArray() @ArrayMinSize(1, { message: 'Choose at least one question to publish, or reject the debrief.' }) @ArrayMaxSize(10) @ArrayUnique((q: PublishDto) => q?.index)
  @ValidateNested({ each: true }) @Type(() => PublishDto) questions?: PublishDto[];
}
export class DecisionResultDto {
  @ApiProperty({ type: [String], description: 'Ids of the questions it went into' }) questionIds!: string[];
  @ApiProperty({ description: 'False when the website could not be told, so pages take up to an hour' }) siteUpdated!: boolean;
}

export class HideDto {
  @ApiProperty() @trim() @IsString() @Length(5, 500, { message: 'Say why, in 5 to 500 characters.' }) reason!: string;
}
export class VisibilityDto {
  @ApiProperty({ description: 'False when the website could not be told, so pages take up to an hour' }) siteUpdated!: boolean;
}
export class HiddenQuestionDto {
  @ApiProperty({ type: QuestionDto }) question!: QuestionDto;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) hiddenAt!: string | null;
}
