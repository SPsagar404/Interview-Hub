import { Module } from '@nestjs/common';
import { SiteService } from '../common/site.service';
import { ClassificationService } from './classification.service';
import { CoverageService } from './coverage.service';
import { IngestService } from './ingest.service';
import { NightlyService } from './nightly.service';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

@Module({
  controllers: [QuestionsController],
  providers: [QuestionsService, CoverageService, IngestService, ClassificationService, SiteService, NightlyService],
  exports: [QuestionsService, CoverageService, IngestService, ClassificationService, SiteService],
})
export class QuestionsModule {}
