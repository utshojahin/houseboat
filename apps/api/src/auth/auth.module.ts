import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { loadEnvironment } from '../config/env.config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { InMemoryUsersRepository } from './users/in-memory-users.repository';
import { PrismaUsersRepository } from './users/prisma-users.repository';
import { USERS_REPOSITORY } from './users/users.repository';

const usePrismaUsersRepository =
  Boolean(process.env.DATABASE_URL) && process.env.NODE_ENV !== 'test';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => {
        const env = loadEnvironment();
        return {
          secret: env.jwtAccessSecret,
          signOptions: {
            expiresIn: env.jwtAccessExpiresInSeconds,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    {
      provide: USERS_REPOSITORY,
      useClass: usePrismaUsersRepository
        ? PrismaUsersRepository
        : InMemoryUsersRepository,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
  exports: [AuthService, USERS_REPOSITORY],
})
export class AuthModule {}
