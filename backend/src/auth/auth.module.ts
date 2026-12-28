import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { loadConfig } from '../common/config';
import { MailService } from '../mail/mail.service';
import { AuthController, MeController } from './auth.controller';
import { AdminGuard, SignedInGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { GoogleService } from './google.service';
import { LimiterService } from './limiter.service';
import { SessionsService } from './sessions.service';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({ secret: loadConfig().jwtSecret, signOptions: { algorithm: 'HS256' as const }, verifyOptions: { algorithms: ['HS256' as const] } }),
    }),
  ],
  controllers: [AuthController, MeController],
  providers: [AuthService, GoogleService, LimiterService, MailService, SessionsService, SignedInGuard, AdminGuard],
  exports: [JwtModule, SignedInGuard, AdminGuard, LimiterService],
})
export class AuthModule {}
