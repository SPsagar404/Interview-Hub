import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const clean = () => Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));
const HANDLE = { message: 'Use 3 to 20 letters, numbers or underscores.' };

export class EmailDto {
  @ApiProperty() @clean() @IsEmail({}, { message: 'Enter a valid email address.' }) @MaxLength(254) email!: string;
}

export class LoginDto extends EmailDto {
  @ApiProperty() @IsString() @Length(1, 128) password!: string;
}

export class RegisterDto extends EmailDto {
  @ApiProperty({ minLength: 10, maxLength: 128 })
  @IsString() @Length(10, 128, { message: 'Use a password of at least 10 characters.' }) password!: string;

  @ApiProperty() @clean() @Matches(/^[a-z0-9_]{3,20}$/, HANDLE) handle!: string;
}

export class TokenDto {
  @ApiProperty() @IsString() @Length(20, 100) token!: string;
}

export class ResetDto extends TokenDto {
  @ApiProperty({ minLength: 10, maxLength: 128 })
  @IsString() @Length(10, 128, { message: 'Use a password of at least 10 characters.' }) password!: string;
}

export class UpdateMeDto {
  @ApiPropertyOptional() @IsOptional() @clean() @Matches(/^[a-z0-9_]{3,20}$/, HANDLE) handle?: string;
}

export class MeDto {
  @ApiProperty() email!: string;
  @ApiProperty() handle!: string;
  @ApiProperty() emailVerified!: boolean;
  @ApiProperty() hasPassword!: boolean;
  @ApiProperty() googleLinked!: boolean;
  @ApiProperty() isAdmin!: boolean;
}

export class SessionDto {
  @ApiProperty() accessToken!: string;
  @ApiProperty({ description: 'Seconds until the access token expires' }) expiresIn!: number;
  @ApiProperty({ type: MeDto }) user!: MeDto;
}

export class DoneDto {
  @ApiProperty() ok!: boolean;
}

export class ProvidersDto {
  @ApiProperty({ description: 'False until Google credentials are configured: hide the button' }) google!: boolean;
}
