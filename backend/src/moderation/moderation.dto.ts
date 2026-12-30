import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuestionDto } from '../questions/questions.dto';
import { AiPolicy, QuestionStatus, RoundType, VerificationTier } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, IsUrl, Length, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested,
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
  @ApiProperty({ type: [String], description: 'Suggested roles' }) roleIds!: string[];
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
  @ApiPropertyOptional({ type: [String], description: 'Every role it is asked for' }) @ValidateIf((_, v) => v !== undefined) @IsArray() @ArrayMaxSize(10) @ArrayUnique() @IsString({ each: true }) @Length(1, 40, { each: true }) roleIds?: string[];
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
/** Corrections to labels. There is no text field: the wording belongs to the person who reported it. */
export class EditQuestionDto {
  @ApiPropertyOptional({ enum: RoundType, enumName: 'RoundType' }) @ValidateIf((_, v) => v !== undefined) @IsEnum(RoundType) roundType?: RoundType;
  @ApiPropertyOptional({ enum: AiPolicy, enumName: 'AiPolicy' }) @ValidateIf((_, v) => v !== undefined) @IsEnum(AiPolicy) aiPolicy?: AiPolicy;
  @ApiPropertyOptional({ type: String, nullable: true }) @IsOptional() @IsString() @Length(1, 40) categoryId?: string | null;
  @ApiPropertyOptional({ type: [String], description: 'Every role it is asked for' }) @ValidateIf((_, v) => v !== undefined) @IsArray() @ArrayMaxSize(10) @ArrayUnique() @IsString({ each: true }) @Length(1, 40, { each: true }) roleIds?: string[];
  @ApiPropertyOptional({ enum: VerificationTier, enumName: 'VerificationTier' }) @ValidateIf((_, v) => v !== undefined) @IsEnum(VerificationTier) verificationTier?: VerificationTier;
  @ApiPropertyOptional({ description: 'Required to change the evidence to VERIFIED' }) @IsOptional() @IsBoolean() proofSeen?: boolean;
}
export class ManageQuery {
  @ApiPropertyOptional() @IsOptional() @trim() @IsString() @MaxLength(100) q?: string;
  @ApiPropertyOptional({ enum: QuestionStatus, enumName: 'QuestionStatus' }) @IsOptional() @IsEnum(QuestionStatus) status?: QuestionStatus;
  @ApiPropertyOptional({ type: Number, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page: number = 1;
}
export class ManagedQuestionDto extends QuestionDto {
  @ApiProperty({ enum: QuestionStatus, enumName: 'QuestionStatus' }) status!: QuestionStatus;
}
export class ManagedPageDto {
  @ApiProperty() total!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty({ type: [ManagedQuestionDto] }) items!: ManagedQuestionDto[];
}
export class HistoryDto {
  @ApiProperty() action!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ format: 'date-time' }) at!: string;
}

/** A question found in a public post. A candidate's own report goes through a debrief. */
export class AddQuestionDto {
  @ApiProperty() @trim() @IsString() @Length(15, 1000, { message: 'Write the question in 15 to 1000 characters.' }) body!: string;
  @ApiProperty() @trim() @IsString() @Length(1, 100) companyName!: string;
  @ApiPropertyOptional({ type: [String], description: 'Every role it is asked for' }) @ValidateIf((_, v) => v !== undefined) @IsArray() @ArrayMaxSize(10) @ArrayUnique() @IsString({ each: true }) @Length(1, 40, { each: true }) roleIds?: string[];
  @ApiPropertyOptional({ type: String, nullable: true }) @IsOptional() @IsString() @MaxLength(40) categoryId?: string | null;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) @IsEnum(RoundType) roundType!: RoundType;
  @ApiProperty({ enum: AiPolicy, enumName: 'AiPolicy' }) @IsEnum(AiPolicy) aiPolicy!: AiPolicy;
  @ApiProperty({ description: 'YYYY-MM' }) @Matches(/^20\d\d-(0[1-9]|1[0-2])$/, { message: 'Choose the month it was asked.' }) askedMonth!: string;
  @ApiProperty({ enum: ['REPORTED', 'UNCONFIRMED'] }) @IsIn(['REPORTED', 'UNCONFIRMED']) tier!: 'REPORTED' | 'UNCONFIRMED';
  @ApiProperty({ description: 'Where it was posted' }) @trim() @IsUrl({ protocols: ['https', 'http'], require_protocol: true }, { message: 'Paste the full link to the post.' }) @MaxLength(500) sourceUrl!: string;
}
export class AddedDto {
  @ApiProperty() id!: string;
  @ApiProperty({ description: 'We already had it, so this became another report of it' }) duplicate!: boolean;
  @ApiProperty() siteUpdated!: boolean;
}
export class AnswerDto {
  @ApiProperty({ type: String, nullable: true, description: 'null takes the answer away' })
  @ValidateIf((_, v) => v !== null) @trim() @IsString() @Length(40, 20_000, { message: 'Write an answer of 40 to 20,000 characters.' }) body!: string | null;
}
export class NoteDto {
  @ApiProperty({ type: String, nullable: true, description: '80 to 150 words. null takes the note away' }) @ValidateIf((_, v) => v !== null) @trim() @IsString() @MaxLength(2000) body!: string | null;
}
export class MergeDto {
  @ApiProperty({ description: 'The question to keep' }) @IsString() @Length(1, 40) intoId!: string;
}
export class AdminQuestionDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: RoundType, enumName: 'RoundType' }) roundType!: RoundType;
  @ApiProperty({ enum: AiPolicy, enumName: 'AiPolicy' }) aiPolicy!: AiPolicy;
  @ApiProperty({ type: String, nullable: true }) categoryId!: string | null;
  @ApiProperty({ type: [String] }) roleIds!: string[];
  @ApiProperty({ type: ManagedQuestionDto }) question!: ManagedQuestionDto;
  @ApiProperty({ type: String, nullable: true }) note!: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Shared by every company that asked this wording' }) answer!: string | null;
  @ApiProperty() answerReviewed!: boolean;
  @ApiProperty({ type: [HistoryDto], description: 'What admins did to it, newest first' }) history!: HistoryDto[];
  @ApiProperty({ type: [QuestionDto], description: 'Same company, closest wording first' }) similar!: QuestionDto[];
}
export class HiddenQuestionDto {
  @ApiProperty({ type: QuestionDto }) question!: QuestionDto;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) hiddenAt!: string | null;
}
