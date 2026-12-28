import { Module } from '@nestjs/common';
import { CoverageService } from './coverage.service';
import { IngestService } from './ingest.service';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

@Module({
  controllers: [QuestionsController],
  providers: [QuestionsService, CoverageService, IngestService],
  exports: [QuestionsService, CoverageService, IngestService],
})
export class QuestionsModule {}
