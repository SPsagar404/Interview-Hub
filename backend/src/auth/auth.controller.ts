import { Body, Controller, Get, HttpCode, Logger, NotFoundException, Patch, Post, Query, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@prisma/client';
import type { CookieOptions, Request, Response } from 'express';
import { loadConfig } from '../common/config';
import { DoneDto, EmailDto, LoginDto, MeDto, ProvidersDto, RegisterDto, ResetDto, SessionDto, TokenDto, UpdateMeDto } from './auth.dto';
import { CurrentUser, OwnSiteGuard, SignedInGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { GoogleError, GoogleService } from './google.service';
import { type Issued, SessionsService, toMe } from './sessions.service';

const REFRESH = 'ih_refresh';
const HANDSHAKE = 'ih_google';
/** Per IP, on top of the per-account limit. */
const Strict = () => Throttle({ default: { limit: 10, ttl: 60_000 } });

function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.header('cookie') ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return undefined;
}

@ApiTags('auth')
@UseGuards(OwnSiteGuard)
@Controller('auth')
export class AuthController {
  private readonly log = new Logger(AuthController.name);
  private readonly config = loadConfig();

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly google: GoogleService,
  ) {}

  @Get('providers')
  @ApiOkResponse({ type: ProvidersDto })
  providers(): ProvidersDto {
    return { google: this.google.enabled };
  }

  @Post('register') @HttpCode(200) @Strict()
  @ApiOkResponse({ type: DoneDto })
  async register(@Body() body: RegisterDto): Promise<DoneDto> {
    await this.auth.register(body);
    return { ok: true };
  }

  @Post('login') @HttpCode(200) @Strict()
  @ApiOkResponse({ type: SessionDto })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response): Promise<SessionDto> {
    return this.send(res, await this.auth.login(body));
  }

  @Post('refresh') @HttpCode(200)
  @ApiOkResponse({ type: SessionDto })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<SessionDto> {
    const raw = readCookie(req, REFRESH);
    try {
      if (!raw) throw new UnauthorizedException('Sign in again.');
      return this.send(res, await this.sessions.rotate(raw));
    } catch (error) {
      if (error instanceof UnauthorizedException) res.clearCookie(REFRESH, this.cookie());
      throw error;
    }
  }

  @Post('logout') @HttpCode(200)
  @ApiOkResponse({ type: DoneDto })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<DoneDto> {
    const raw = readCookie(req, REFRESH);
    if (raw) await this.sessions.end(raw);
    res.clearCookie(REFRESH, this.cookie());
    return { ok: true };
  }

  @Post('verify-email') @HttpCode(200) @Strict()
  @ApiOkResponse({ type: DoneDto })
  async verify(@Body() { token }: TokenDto): Promise<DoneDto> {
    await this.auth.verifyEmail(token);
    return { ok: true };
  }

  @Post('resend-verification') @HttpCode(200) @Strict() @UseGuards(SignedInGuard)
  @ApiBearerAuth() @ApiOkResponse({ type: DoneDto })
  async resend(@CurrentUser() user: User): Promise<DoneDto> {
    await this.auth.resendVerification(user);
    return { ok: true };
  }

  @Post('forgot') @HttpCode(200) @Strict()
  @ApiOkResponse({ type: DoneDto })
  forgot(@Body() { email }: EmailDto): DoneDto {
    this.auth.forgot(email);
    return { ok: true };
  }

  @Post('reset') @HttpCode(200) @Strict()
  @ApiOkResponse({ type: DoneDto })
  async reset(@Body() body: ResetDto): Promise<DoneDto> {
    await this.auth.reset(body);
    return { ok: true };
  }

  @Get('google') @ApiExcludeEndpoint()
  async googleStart(@Query('next') next: unknown, @Res() res: Response): Promise<void> {
    if (!this.google.enabled) throw new NotFoundException();
    const { url, cookie } = await this.google.begin(next);
    res.cookie(HANDSHAKE, cookie, { ...this.cookie(), maxAge: 600_000 });
    res.redirect(url);
  }

  @Get('google/callback') @ApiExcludeEndpoint()
  async googleReturn(@Req() req: Request, @Res() res: Response): Promise<void> {
    if (!this.google.enabled) throw new NotFoundException();
    const site = this.config.webOrigins[0]!;
    res.clearCookie(HANDSHAKE, this.cookie());
    try {
      const { user, next } = await this.google.finish(req.query, readCookie(req, HANDSHAKE));
      this.send(res, await this.sessions.start(user));
      res.redirect(`${site}/signed-in?next=${encodeURIComponent(next)}`);
    } catch (error) {
      if (!(error instanceof GoogleError)) this.log.error(error);
      else if (error.code === 'google') this.log.warn(`Google sign-in refused: ${error.message}`);
      res.redirect(`${site}/sign-in?error=${error instanceof GoogleError ? error.code : 'google'}`);
    }
  }

  private cookie(): CookieOptions {
    // Lax, because the reply from Google arrives as a top-level link from another site.
    return { httpOnly: true, secure: this.config.secureCookies, sameSite: 'lax', path: new URL(`${this.config.apiUrl}/auth`).pathname };
  }

  private send(res: Response, { session, refreshToken, expiresAt }: Issued): SessionDto {
    res.cookie(REFRESH, refreshToken, { ...this.cookie(), expires: expiresAt });
    return session;
  }
}

@ApiTags('me') @ApiBearerAuth()
@UseGuards(SignedInGuard)
@Controller('me')
export class MeController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  @ApiOkResponse({ type: MeDto })
  me(@CurrentUser() user: User): MeDto {
    return toMe(user);
  }

  @Patch()
  @ApiOkResponse({ type: MeDto })
  async update(@CurrentUser() user: User, @Body() { handle }: UpdateMeDto): Promise<MeDto> {
    return toMe(handle ? await this.auth.updateHandle(user, handle) : user);
  }
}
