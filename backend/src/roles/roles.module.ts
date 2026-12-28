import { Module } from '@nestjs/common';
import { QuestionsModule } from '../questions/questions.module';
import { RolesController } from './roles.controller';

@Module({ imports: [QuestionsModule], controllers: [RolesController] })
export class RolesModule {}
