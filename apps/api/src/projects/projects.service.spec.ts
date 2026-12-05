import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { MilestoneStatus, PriorityLevel, ProjectStatus } from '@prisma/client';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import type { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from './projects.service';

const actor: AuthenticatedUser = {
  id: '11111111-1111-4111-8111-111111111102',
  name: 'Maya Lin',
  email: 'producer@houseboat.example',
  role: Role.MANAGER,
  roleLabel: 'Manager / Producer',
  isActive: true,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

describe('ProjectsService', () => {
  let service: ProjectsService;
  let prisma: {
    user: { findUnique: jest.Mock; findMany: jest.Mock };
    project: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    milestone: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    activityLog: { create: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), findMany: jest.fn() },
      project: {
        count: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      milestone: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      activityLog: { create: jest.fn().mockResolvedValue({}) },
    };

    service = new ProjectsService(prisma as unknown as PrismaService);
  });

  it('creates a project with an active owner and records an activity log', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: actor.id, isActive: true });
    prisma.project.findUnique.mockResolvedValue(null);
    prisma.project.create.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222201',
      code: 'HB-300',
      title: 'Harbor Winter Shoot',
      status: ProjectStatus.PRE_PRODUCTION,
      priority: PriorityLevel.HIGH,
      ownerId: actor.id,
      owner: { id: actor.id, name: actor.name },
      milestones: [],
    });

    const result = await service.createProject(
      {
        code: 'HB-300',
        title: 'Harbor Winter Shoot',
        priority: PriorityLevel.HIGH,
        startDate: '2026-12-10T00:00:00.000Z',
        dueDate: '2026-12-20T00:00:00.000Z',
      },
      actor,
    );

    expect(result.project.code).toBe('HB-300');
    expect(prisma.activityLog.create).toHaveBeenCalledTimes(1);
  });

  it('rejects dueDate earlier than startDate', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: actor.id, isActive: true });

    await expect(
      service.createProject(
        {
          title: 'Invalid Schedule Production',
          startDate: '2026-12-20T00:00:00.000Z',
          dueDate: '2026-12-10T00:00:00.000Z',
        },
        actor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects duplicate project codes with ConflictException', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: actor.id, isActive: true });
    prisma.project.findUnique.mockResolvedValue({ id: 'existing-id' });

    await expect(
      service.createProject(
        {
          code: 'HB-204',
          title: 'Duplicate Code Production',
        },
        actor,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects inactive project owner', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'inactive-id', isActive: false });

    await expect(
      service.createProject(
        {
          title: 'Owner Check Production',
          ownerId: 'inactive-id',
        },
        actor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents updating a milestone belonging to a different project (IDOR protection)', async () => {
    prisma.milestone.findFirst.mockResolvedValue(null);

    await expect(
      service.updateMilestone(
        '22222222-2222-4222-8222-222222222201',
        '33333333-3333-4333-8333-333333333399',
        { status: MilestoneStatus.COMPLETED },
        actor,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('archives and restores a project cleanly', async () => {
    const projectId = '22222222-2222-4222-8222-222222222201';
    prisma.project.findUnique.mockResolvedValue({
      id: projectId,
      title: 'Archive Candidate',
      status: ProjectStatus.IN_PRODUCTION,
      archivedAt: null,
    });
    prisma.project.update.mockResolvedValue({
      id: projectId,
      title: 'Archive Candidate',
      status: ProjectStatus.ARCHIVED,
      archivedAt: new Date(),
    });

    const archived = await service.archiveProject(projectId, actor);
    expect(archived.project.status).toBe(ProjectStatus.ARCHIVED);

    prisma.project.findUnique.mockResolvedValue({
      id: projectId,
      title: 'Archive Candidate',
      status: ProjectStatus.ARCHIVED,
      archivedAt: new Date(),
    });
    prisma.project.update.mockResolvedValue({
      id: projectId,
      title: 'Archive Candidate',
      status: ProjectStatus.PRE_PRODUCTION,
      archivedAt: null,
    });

    const restored = await service.restoreProject(projectId, actor);
    expect(restored.project.status).toBe(ProjectStatus.PRE_PRODUCTION);
    expect(restored.project.archivedAt).toBeNull();
  });
});
