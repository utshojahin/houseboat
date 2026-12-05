import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {
  getRoleLabel,
  listRoleDefinitions,
  type AuthenticatedUser,
  type RoleDefinition,
} from './roles.config';
import {
  USERS_REPOSITORY,
  type UserRecord,
  type UsersRepository,
} from './users/users.repository';

export interface LoginResult {
  accessToken: string;
  user: AuthenticatedUser;
  roles: RoleDefinition[];
}

@Injectable()
export class AuthService {
  // Precomputed dummy hash prevents timing side-channels when email is not found.
  private readonly fallbackHash =
    '$2b$10$CwTycUXWue0Thq9StjUM0uJ8u1qP9X2F1p3bX8qP5yU7l4nH2pN1K';

  constructor(
    @Inject(USERS_REPOSITORY) private readonly usersRepository: UsersRepository,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.usersRepository.findByEmail(email);

    if (!user) {
      await bcrypt.compare(password, this.fallbackHash);
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.isActive) {
      throw new ForbiddenException(
        'Your account is inactive. Contact an administrator.',
      );
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      user: this.toAuthenticatedUser(user),
      roles: listRoleDefinitions(),
    };
  }

  toAuthenticatedUser(user: UserRecord): AuthenticatedUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      roleLabel: getRoleLabel(user.role),
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
