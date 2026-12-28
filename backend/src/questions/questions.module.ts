import { Module } from '@nestjs/common';
import { ClassificationService } from './classification.service';
import { CoverageService } from './coverage.service';
import { IngestService } from './ingest.service';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

@Module({
  controllers: [QuestionsController],
  providers: [QuestionsService, CoverageService, IngestService, ClassificationService],
  exports: [QuestionsService, CoverageService, IngestService, ClassificationService],
})
export class QuestionsModule {}
