import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min, ValidateIf } from 'class-validator';

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : v);
const trim = () => Transform(({ value }) => (Array.isArray(value) ? value.map(clean).filter((v) => v !== '') : clean(value)));

export const KINDS = ['companies', 'roles', 'topics'] as const;

/** A company, role or topic. The address (slug) never changes, so links and search results keep working. */
export class EntryDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true, description: 'Sector of a company, family of a role' }) group!: string | null;
  @ApiProperty({ type: [String], description: 'Other names people type for it' }) aliases!: string[];
  @ApiProperty() questions!: number;
}
export class SaveEntryDto {
  @ApiProperty() @trim() @IsString() @Length(1, 100) name!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) @IsOptional() @trim() @IsString() @MaxLength(60) group?: string | null;
  @ApiPropertyOptional({ type: [String] }) @ValidateIf((_, v) => v !== undefined) @trim() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @Length(1, 100, { each: true }) aliases?: string[];
}

export class PageQuery {
  @ApiPropertyOptional() @IsOptional() @trim() @IsString() @MaxLength(100) q?: string;
  @ApiPropertyOptional({ type: Number, default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page: number = 1;
}

/** An account. It never says what the person sent, so it cannot be tied to a question. */
export class PersonDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() handle!: string;
  @ApiProperty({ format: 'date-time' }) joinedAt!: string;
  @ApiProperty() emailVerified!: boolean;
  @ApiProperty() isAdmin!: boolean;
  @ApiProperty({ description: 'Cannot send debriefs' }) blocked!: boolean;
}
export class PeoplePageDto {
  @ApiProperty() total!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty({ type: [PersonDto] }) items!: PersonDto[];
}
export class BlockDto {
  @ApiProperty() @IsBoolean() blocked!: boolean;
}
