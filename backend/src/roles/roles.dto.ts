import { ApiProperty } from '@nestjs/swagger';
import { CoverageDto } from '../questions/coverage.dto';

export class RoleSummaryDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty() family!: string;
  @ApiProperty() questionCount!: number;
}

export class CategorySummaryDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty() questionCount!: number;
}

export class RoleDto extends CoverageDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty() family!: string;
  @ApiProperty({ type: [String] }) titleVariants!: string[];
}

export class CategoryDto extends CoverageDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
}
