import { Module } from '@nestjs/common';
import { CompaniesModule } from '../companies/companies.module';
import { QuestionsModule } from '../questions/questions.module';
import { MetaController } from './meta.controller';

@Module({ imports: [QuestionsModule, CompaniesModule], controllers: [MetaController] })
export class MetaModule {}
