import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { loadEnvironment } from '../config/env.config';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { AUTH_COOKIE_NAME } from './guards/jwt-auth.guard';
import {
  listRoleDefinitions,
  Role,
  type AuthenticatedUser,
} from './roles.config';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const env = loadEnvironment();
    const result = await this.authService.login(dto.email, dto.password);

    response.cookie(AUTH_COOKIE_NAME, result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      path: '/',
      maxAge: env.jwtAccessExpiresInSeconds * 1000,
    });

    return {
      user: result.user,
      roles: result.roles,
    };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) response: Response) {
    const env = loadEnvironment();
    response.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      path: '/',
    });

    return { ok: true };
  }

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  @Get('roles')
  getRoles() {
    return { roles: listRoleDefinitions() };
  }

  @Roles(Role.ADMIN)
  @Get('permissions/admin')
  checkAdminPermission(@CurrentUser() user: AuthenticatedUser) {
    return { ok: true, scope: 'admin', role: user.role, roleLabel: user.roleLabel };
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Get('permissions/manager')
  checkManagerPermission(@CurrentUser() user: AuthenticatedUser) {
    return { ok: true, scope: 'manager', role: user.role, roleLabel: user.roleLabel };
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.TEAM_MEMBER)
  @Get('permissions/member')
  checkMemberPermission(@CurrentUser() user: AuthenticatedUser) {
    return { ok: true, scope: 'member', role: user.role, roleLabel: user.roleLabel };
  }
}
