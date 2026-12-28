import { ApiProperty } from '@nestjs/swagger';
import { CoverageDto } from '../questions/coverage.dto';

export class CompanySummaryDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) sector!: string | null;
  @ApiProperty() questionCount!: number;
  @ApiProperty({ type: String, nullable: true, description: 'YYYY-MM' }) lastAskedMonth!: string | null;
}

export class CompanyDto extends CoverageDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) sector!: string | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Median interview length from accepted debriefs, in minutes' })
  medianDurationMin!: number | null;
}

export class CompanyRoleDto extends CoverageDto {
  @ApiProperty() companySlug!: string;
  @ApiProperty() companyName!: string;
  @ApiProperty() roleSlug!: string;
  @ApiProperty() roleTitle!: string;
}
