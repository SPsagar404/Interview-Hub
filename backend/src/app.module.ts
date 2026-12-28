import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { loadConfig } from './common/config';
import { PublicCacheInterceptor } from './common/public-cache.interceptor';
import { RateLimitGuard } from './common/rate-limit.guard';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CompaniesModule } from './companies/companies.module';
import { DebriefsModule } from './debriefs/debriefs.module';
import { HealthController } from './health/health.controller';
import { MetaModule } from './meta/meta.module';
import { ModerationModule } from './moderation/moderation.module';
import { PrismaModule } from './prisma/prisma.module';
import { QuestionsModule } from './questions/questions.module';
import { RolesModule } from './roles/roles.module';
import { SavedModule } from './saved/saved.module';
import { TracksModule } from './tracks/tracks.module';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({ useFactory: () => [{ ttl: 60_000, limit: loadConfig().rateLimit }] }),
    PrismaModule, QuestionsModule, CompaniesModule, RolesModule, MetaModule,
    AuthModule, TracksModule, SavedModule, DebriefsModule, ModerationModule, AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_INTERCEPTOR, useClass: PublicCacheInterceptor },
  ],
})
export class AppModule {}
