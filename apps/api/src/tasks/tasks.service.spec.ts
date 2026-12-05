import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PriorityLevel, TaskStatus } from '@prisma/client';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import type { PrismaService } from '../prisma/prisma.service';
import { isTaskOverdue, TasksService } from './tasks.service';

const PROJECT_ID = '22222222-2222-4222-8222-222222222201';
const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const MEMBER_ID = '11111111-1111-4111-8111-111111111103';

const managerActor: AuthenticatedUser = {
  id: MANAGER_ID,
  name: 'Maya Lin',
  email: 'producer@houseboat.example',
  role: Role.MANAGER,
  roleLabel: 'Manager / Producer',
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

describe('isTaskOverdue', () => {
  const now = new Date('2026-12-05T12:00:00.000Z');

  it('flags past-due active non-DONE tasks as overdue', () => {
    expect(
      isTaskOverdue(new Date('2026-12-04T12:00:00.000Z'), TaskStatus.IN_PROGRESS, null, now),
    ).toBe(true);
  });

  it('does not flag DONE, archived, null, or future tasks as overdue', () => {
    expect(
      isTaskOverdue(new Date('2026-12-04T12:00:00.000Z'), TaskStatus.DONE, null, now),
    ).toBe(false);
    expect(
      isTaskOverdue(
        new Date('2026-12-04T12:00:00.000Z'),
        TaskStatus.TODO,
        new Date('2026-12-04T15:00:00.000Z'),
        now,
      ),
    ).toBe(false);
    expect(isTaskOverdue(null, TaskStatus.TODO, null, now)).toBe(false);
    expect(
      isTaskOverdue(new Date('2026-12-08T12:00:00.000Z'), TaskStatus.TODO, null, now),
    ).toBe(false);
  });
});

describe('TasksService', () => {
  let service: TasksService;
  let prisma: {
    project: { findUnique: jest.Mock };
    user: { findUnique: jest.Mock };
    task: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    activityLog: { create: jest.Mock; findMany: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      project: { findUnique: jest.fn() },
      user: { findUnique: jest.fn() },
      task: {
        count: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      activityLog: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    service = new TasksService(prisma as unknown as PrismaService);
  });

  it('rejects creating a task in an archived project', async () => {
    prisma.project.findUnique.mockResolvedValue({
      id: PROJECT_ID,
      archivedAt: new Date('2026-12-01T00:00:00.000Z'),
    });

    await expect(
      service.createTask(
        { projectId: PROJECT_ID, title: 'Archived Project Task' },
        managerActor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects assigning a task to an inactive user', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: PROJECT_ID, archivedAt: null });
    prisma.user.findUnique.mockResolvedValue({ id: 'inactive-id', isActive: false });

    await expect(
      service.createTask(
        {
          projectId: PROJECT_ID,
          title: 'Inactive Assignee Task',
          assigneeId: '11111111-1111-4111-8111-111111111104',
        },
        managerActor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows Team Member to update status on their own assigned task and logs status change', async () => {
    const taskId = '44444444-4444-4444-8444-444444444401';
    prisma.task.findUnique.mockResolvedValue({
      id: taskId,
      projectId: PROJECT_ID,
      title: 'Deliver 5.1 mix',
      status: TaskStatus.IN_PROGRESS,
      assigneeId: MEMBER_ID,
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
      archivedAt: null,
    });
    prisma.task.update.mockResolvedValue({
      id: taskId,
      projectId: PROJECT_ID,
      title: 'Deliver 5.1 mix',
      status: TaskStatus.DONE,
      priority: PriorityLevel.HIGH,
      assigneeId: MEMBER_ID,
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
      archivedAt: null,
    });

    const result = await service.updateTask(
      taskId,
      { status: TaskStatus.DONE },
      memberActor,
    );

    expect(result.task.status).toBe(TaskStatus.DONE);
    expect(result.task.isOverdue).toBe(false);
    expect(prisma.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'TASK_STATUS_CHANGED',
        }),
      }),
    );
  });

  it('blocks Team Member from editing tasks assigned to others or restricted fields', async () => {
    const taskId = '44444444-4444-4444-8444-444444444402';

    prisma.task.findUnique.mockResolvedValue({
      id: taskId,
      projectId: PROJECT_ID,
      title: 'Someone else task',
      status: TaskStatus.TODO,
      assigneeId: MANAGER_ID,
    });

    await expect(
      service.updateTask(taskId, { status: TaskStatus.DONE }, memberActor),
    ).rejects.toThrow(ForbiddenException);

    prisma.task.findUnique.mockResolvedValue({
      id: taskId,
      projectId: PROJECT_ID,
      title: 'Own task',
      status: TaskStatus.TODO,
      assigneeId: MEMBER_ID,
    });

    await expect(
      service.updateTask(taskId, { priority: PriorityLevel.URGENT }, memberActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('logs both status change and assignment change when manager updates task', async () => {
    const taskId = '44444444-4444-4444-8444-444444444403';
    prisma.task.findUnique.mockResolvedValue({
      id: taskId,
      projectId: PROJECT_ID,
      title: 'Confirm permit',
      status: TaskStatus.TODO,
      assigneeId: null,
      dueDate: null,
      archivedAt: null,
    });
    prisma.user.findUnique.mockResolvedValue({ id: MEMBER_ID, isActive: true });
    prisma.task.update.mockResolvedValue({
      id: taskId,
      projectId: PROJECT_ID,
      title: 'Confirm permit',
      status: TaskStatus.IN_PROGRESS,
      priority: PriorityLevel.HIGH,
      assigneeId: MEMBER_ID,
      dueDate: null,
      archivedAt: null,
    });

    await service.updateTask(
      taskId,
      { status: TaskStatus.IN_PROGRESS, assigneeId: MEMBER_ID },
      managerActor,
    );

    expect(prisma.activityLog.create).toHaveBeenCalledTimes(2);
  });
});
