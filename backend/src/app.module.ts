import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { loadConfig } from './common/config';
import { PublicCacheInterceptor } from './common/public-cache.interceptor';
import { RateLimitGuard } from './common/rate-limit.guard';
import { CompaniesModule } from './companies/companies.module';
import { HealthController } from './health/health.controller';
import { MetaModule } from './meta/meta.module';
import { PrismaModule } from './prisma/prisma.module';
import { QuestionsModule } from './questions/questions.module';
import { RolesModule } from './roles/roles.module';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({ useFactory: () => [{ ttl: 60_000, limit: loadConfig().rateLimit }] }),
    PrismaModule, QuestionsModule, CompaniesModule, RolesModule, MetaModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_INTERCEPTOR, useClass: PublicCacheInterceptor },
  ],
})
export class AppModule {}
