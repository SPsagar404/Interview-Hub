import { ApiProperty } from '@nestjs/swagger';
import { CoverageDto, StudyItemDto } from '../questions/coverage.dto';

export class RoleSummaryDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty() family!: string;
  @ApiProperty() questionCount!: number;
}

export class CategorySummaryDto {
  @ApiProperty({ description: 'Different questions with a full answer' }) answered!: number;
  @ApiProperty({ description: 'At least half of its questions have an answer, so it is shown as a study page' }) isStudy!: boolean;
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
  @ApiProperty({ type: [StudyItemDto], description: 'Each live question once, with its answer. Empty until at least half of them have one' }) study!: StudyItemDto[];
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
}
