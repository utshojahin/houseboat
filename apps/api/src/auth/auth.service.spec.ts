import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { Role } from './roles.config';
import type { UserRecord, UsersRepository } from './users/users.repository';

describe('AuthService', () => {
  let service: AuthService;
  let mockRepo: jest.Mocked<UsersRepository>;
  let jwtService: JwtService;
  let validUser: UserRecord;

  beforeAll(async () => {
    const hash = await bcrypt.hash('ValidTestPass!2026', 10);
    validUser = {
      id: 'user-1',
      name: 'Maya Lin',
      email: 'producer@houseboat.example',
      passwordHash: hash,
      role: Role.MANAGER,
      isActive: true,
      createdAt: '2026-12-05T00:00:00.000Z',
      updatedAt: '2026-12-05T00:00:00.000Z',
    };
  });

  beforeEach(() => {
    mockRepo = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
    };
    jwtService = new JwtService({
      secret: 'unit-test-secret-key-at-least-32-chars',
      signOptions: { expiresIn: 900 },
    });
    service = new AuthService(mockRepo, jwtService);
  });

  it('authenticates active users with valid credentials and omits passwordHash', async () => {
    mockRepo.findByEmail.mockResolvedValue(validUser);

    const result = await service.login('producer@houseboat.example', 'ValidTestPass!2026');

    expect(result.accessToken).toEqual(expect.any(String));
    expect(result.user.email).toBe('producer@houseboat.example');
    expect(result.user.role).toBe(Role.MANAGER);
    expect('passwordHash' in result.user).toBe(false);
  });

  it('rejects unknown emails with UnauthorizedException', async () => {
    mockRepo.findByEmail.mockResolvedValue(null);

    await expect(
      service.login('nobody@houseboat.example', 'ValidTestPass!2026'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects invalid passwords with UnauthorizedException', async () => {
    mockRepo.findByEmail.mockResolvedValue(validUser);

    await expect(
      service.login('producer@houseboat.example', 'WrongPassword!123'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects inactive accounts with ForbiddenException', async () => {
    mockRepo.findByEmail.mockResolvedValue({
      ...validUser,
      isActive: false,
    });

    await expect(
      service.login('producer@houseboat.example', 'ValidTestPass!2026'),
    ).rejects.toThrow(ForbiddenException);
  });
});
