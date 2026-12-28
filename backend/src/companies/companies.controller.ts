import { Controller, Get, Param } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PublicCache } from '../common/public-cache.interceptor';
import { CompanyDto, CompanyRoleDto, CompanySummaryDto } from './companies.dto';
import { CompaniesService } from './companies.service';

@ApiTags('companies')
@PublicCache()
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get()
  @ApiOkResponse({ type: [CompanySummaryDto] })
  list(): Promise<CompanySummaryDto[]> {
    return this.companies.list();
  }

  @Get(':slug')
  @ApiOkResponse({ type: CompanyDto })
  get(@Param('slug') slug: string): Promise<CompanyDto> {
    return this.companies.get(slug);
  }

  @Get(':slug/roles/:role')
  @ApiOkResponse({ type: CompanyRoleDto })
  getRole(@Param('slug') slug: string, @Param('role') role: string): Promise<CompanyRoleDto> {
    return this.companies.getRole(slug, role);
  }
}
