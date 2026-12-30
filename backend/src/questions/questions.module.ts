import { Module } from '@nestjs/common';
import { AnswersService } from './answers.service';
import { StudyService } from './study.service';
import { SiteService } from '../common/site.service';
import { ClassificationService } from './classification.service';
import { CoverageService } from './coverage.service';
import { IngestService } from './ingest.service';
import { NightlyService } from './nightly.service';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

@Module({
  controllers: [QuestionsController],
  providers: [AnswersService, StudyService, QuestionsService, CoverageService, IngestService, ClassificationService, SiteService, NightlyService],
  exports: [AnswersService, StudyService, QuestionsService, CoverageService, IngestService, ClassificationService, SiteService],
})
export class QuestionsModule {}
