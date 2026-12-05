import { BadRequestException, ConflictException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import type { PrismaService } from '../prisma/prisma.service';
import { TeamService } from './team.service';

const ADMIN_ID = '11111111-1111-4111-8111-111111111101';
const MEMBER_ID = '11111111-1111-4111-8111-111111111103';

const adminActor: AuthenticatedUser = {
  id: ADMIN_ID,
  name: 'Alex Mercer',
  email: 'admin@houseboat.example',
  role: Role.ADMIN,
  roleLabel: 'Admin',
  isActive: true,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

const memberActor: AuthenticatedUser = {
  id: MEMBER_ID,
  name: 'Samira Patel',
  email: 'member@houseboat.example',
  role: Role.TEAM_MEMBER,
  roleLabel: 'Team Member',
  isActive: true,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

describe('TeamService', () => {
  let service: TeamService;
  let prisma: {
    user: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    activityLog: { create: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      user: {
        count: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      activityLog: { create: jest.fn().mockResolvedValue({}) },
    };
    service = new TeamService(prisma as unknown as PrismaService);
  });

  it('forces active-only directory visibility for Team Members', async () => {
    prisma.user.count.mockResolvedValue(0);

    await service.listMembers({ isActive: false }, memberActor);

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ isActive: true }),
      }),
    );
  });

  it('rejects duplicate emails when creating a member', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: MEMBER_ID });

    await expect(
      service.createMember(
        {
          name: 'Duplicate User',
          email: 'member@houseboat.example',
          password: 'ValidPassword!2026',
        },
        adminActor,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks an admin from deactivating their own account', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: ADMIN_ID,
      role: UserRole.ADMIN,
      isActive: true,
    });

    await expect(
      service.updateMember(ADMIN_ID, { isActive: false }, adminActor),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks demoting the last active administrator', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: ADMIN_ID,
      role: UserRole.ADMIN,
      isActive: true,
    });
    prisma.user.count.mockResolvedValue(0);

    await expect(
      service.updateMember(ADMIN_ID, { role: UserRole.MANAGER }, adminActor),
    ).rejects.toThrow(BadRequestException);
  });

  it('logs role and activation changes when updating another user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: MEMBER_ID,
      role: UserRole.TEAM_MEMBER,
      isActive: true,
    });
    prisma.user.update.mockResolvedValue({
      id: MEMBER_ID,
      name: 'Samira Patel',
      email: 'member@houseboat.example',
      role: UserRole.MANAGER,
      jobTitle: 'Producer',
      department: 'Post',
      isActive: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { ownedProjects: 0, assignedTasks: 1 },
    });

    const result = await service.updateMember(
      MEMBER_ID,
      { role: UserRole.MANAGER, isActive: false },
      adminActor,
    );

    expect(result.member.role).toBe(UserRole.MANAGER);
    expect(result.member.isActive).toBe(false);
    expect(prisma.activityLog.create).toHaveBeenCalledTimes(2);
  });
});
