import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PriorityLevel, Prisma, TaskStatus } from '@prisma/client';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateTaskDto } from './dto/create-task.dto';
import { TaskDueFilter, type ListTasksQueryDto } from './dto/list-tasks.query.dto';
import type { UpdateTaskDto } from './dto/update-task.dto';

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  jobTitle: true,
} as const;

const PROJECT_SUMMARY_SELECT = {
  id: true,
  code: true,
  title: true,
  status: true,
} as const;

export function isTaskOverdue(
  dueDate: Date | null,
  status: TaskStatus,
  archivedAt: Date | null,
  now: Date = new Date(),
): boolean {
  if (!dueDate || archivedAt || status === TaskStatus.DONE) {
    return false;
  }
  return dueDate.getTime() < now.getTime();
}

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async listTasks(query: ListTasksQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const now = new Date();

    const where: Prisma.TaskWhereInput = {};

    if (!query.includeArchived) {
      where.archivedAt = null;
    }

    if (query.projectId) {
      where.projectId = query.projectId;
    }

    if (query.unassignedOnly) {
      where.assigneeId = null;
    } else if (query.assigneeId) {
      where.assigneeId = query.assigneeId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.priority) {
      where.priority = query.priority;
    }

    if (query.dueFilter) {
      this.applyDueFilter(where, query.dueFilter, now);
    } else if (query.dueBefore || query.dueAfter) {
      where.dueDate = {
        ...(query.dueAfter ? { gte: new Date(query.dueAfter) } : {}),
        ...(query.dueBefore ? { lte: new Date(query.dueBefore) } : {}),
      };
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { project: { is: { title: { contains: query.search, mode: 'insensitive' } } } },
        { project: { is: { code: { contains: query.search, mode: 'insensitive' } } } },
        { assignee: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    const [total, tasks] = await Promise.all([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ archivedAt: 'asc' }, { dueDate: 'asc' }, { updatedAt: 'desc' }],
        include: {
          project: { select: PROJECT_SUMMARY_SELECT },
          assignee: { select: USER_SUMMARY_SELECT },
          createdBy: { select: USER_SUMMARY_SELECT },
        },
      }),
    ]);

    return {
      items: tasks.map((task) => ({
        ...task,
        isOverdue: isTaskOverdue(task.dueDate, task.status, task.archivedAt, now),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getTaskById(id: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        project: { select: PROJECT_SUMMARY_SELECT },
        assignee: { select: USER_SUMMARY_SELECT },
        createdBy: { select: USER_SUMMARY_SELECT },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found.');
    }

    const activity = await this.prisma.activityLog.findMany({
      where: { entityType: 'Task', entityId: id },
      orderBy: [{ createdAt: 'desc' }],
      take: 25,
      include: {
        actor: { select: { id: true, name: true, role: true } },
      },
    });

    return {
      task: {
        ...task,
        isOverdue: isTaskOverdue(task.dueDate, task.status, task.archivedAt),
      },
      activity,
    };
  }

  async createTask(dto: CreateTaskDto, actor: AuthenticatedUser) {
    await this.assertActiveProject(dto.projectId);

    if (dto.assigneeId) {
      await this.assertActiveAssignee(dto.assigneeId);
    }

    const task = await this.prisma.task.create({
      data: {
        projectId: dto.projectId,
        title: dto.title,
        description: dto.description ?? null,
        status: dto.status ?? TaskStatus.TODO,
        priority: dto.priority ?? PriorityLevel.MEDIUM,
        assigneeId: dto.assigneeId ?? null,
        createdById: actor.id,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
      include: {
        project: { select: PROJECT_SUMMARY_SELECT },
        assignee: { select: USER_SUMMARY_SELECT },
        createdBy: { select: USER_SUMMARY_SELECT },
      },
    });

    await this.recordActivity(actor.id, task.id, 'TASK_CREATED', {
      projectId: task.projectId,
      title: task.title,
      status: task.status,
      priority: task.priority,
      assigneeId: task.assigneeId,
    });

    return {
      task: {
        ...task,
        isOverdue: isTaskOverdue(task.dueDate, task.status, task.archivedAt),
      },
    };
  }

  async updateTask(id: string, dto: UpdateTaskDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Task not found.');
    }

    this.assertUpdatePermissions(existing, dto, actor);

    if (dto.projectId !== undefined && dto.projectId !== existing.projectId) {
      await this.assertActiveProject(dto.projectId);
    }

    if (dto.assigneeId !== undefined && dto.assigneeId !== null) {
      await this.assertActiveAssignee(dto.assigneeId);
    }

    const nextDueDate =
      dto.dueDate === undefined
        ? existing.dueDate
        : dto.dueDate === null
          ? null
          : new Date(dto.dueDate);

    const task = await this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
        ...(dto.dueDate !== undefined ? { dueDate: nextDueDate } : {}),
      },
      include: {
        project: { select: PROJECT_SUMMARY_SELECT },
        assignee: { select: USER_SUMMARY_SELECT },
        createdBy: { select: USER_SUMMARY_SELECT },
      },
    });

    if (dto.status !== undefined && dto.status !== existing.status) {
      await this.recordActivity(actor.id, task.id, 'TASK_STATUS_CHANGED', {
        title: task.title,
        fromStatus: existing.status,
        toStatus: dto.status,
      });
    }

    if (dto.assigneeId !== undefined && dto.assigneeId !== existing.assigneeId) {
      await this.recordActivity(actor.id, task.id, 'TASK_ASSIGNED', {
        title: task.title,
        fromAssigneeId: existing.assigneeId,
        toAssigneeId: dto.assigneeId,
      });
    }

    const otherFieldChanged =
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.priority !== undefined ||
      dto.dueDate !== undefined ||
      dto.projectId !== undefined;

    if (otherFieldChanged) {
      await this.recordActivity(actor.id, task.id, 'TASK_UPDATED', {
        title: task.title,
        priority: task.priority,
        dueDate: task.dueDate ? task.dueDate.toISOString() : null,
      });
    }

    return {
      task: {
        ...task,
        isOverdue: isTaskOverdue(task.dueDate, task.status, task.archivedAt),
      },
    };
  }

  async archiveTask(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Task not found.');
    }

    const task = await this.prisma.task.update({
      where: { id },
      data: {
        archivedAt: existing.archivedAt ?? new Date(),
      },
      include: {
        project: { select: PROJECT_SUMMARY_SELECT },
        assignee: { select: USER_SUMMARY_SELECT },
        createdBy: { select: USER_SUMMARY_SELECT },
      },
    });

    await this.recordActivity(actor.id, task.id, 'TASK_ARCHIVED', {
      title: task.title,
    });

    return {
      task: {
        ...task,
        isOverdue: isTaskOverdue(task.dueDate, task.status, task.archivedAt),
      },
    };
  }

  async restoreTask(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Task not found.');
    }

    const task = await this.prisma.task.update({
      where: { id },
      data: {
        archivedAt: null,
      },
      include: {
        project: { select: PROJECT_SUMMARY_SELECT },
        assignee: { select: USER_SUMMARY_SELECT },
        createdBy: { select: USER_SUMMARY_SELECT },
      },
    });

    await this.recordActivity(actor.id, task.id, 'TASK_RESTORED', {
      title: task.title,
    });

    return {
      task: {
        ...task,
        isOverdue: isTaskOverdue(task.dueDate, task.status, task.archivedAt),
      },
    };
  }

  private assertUpdatePermissions(
    existing: { assigneeId: string | null },
    dto: UpdateTaskDto,
    actor: AuthenticatedUser,
  ): void {
    if (actor.role === Role.ADMIN || actor.role === Role.MANAGER) {
      return;
    }

    if (existing.assigneeId !== actor.id) {
      throw new ForbiddenException('You can only update tasks assigned to you.');
    }

    const restrictedFieldRequested =
      dto.projectId !== undefined ||
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.priority !== undefined ||
      dto.assigneeId !== undefined ||
      dto.dueDate !== undefined;

    if (restrictedFieldRequested) {
      throw new ForbiddenException(
        'Team members may only update status on tasks assigned to them.',
      );
    }
  }

  private applyDueFilter(
    where: Prisma.TaskWhereInput,
    dueFilter: TaskDueFilter,
    now: Date,
  ): void {
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const endOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
    );
    const sevenDaysAhead = new Date(endOfToday.getTime() + 7 * 86400000);

    switch (dueFilter) {
      case TaskDueFilter.OVERDUE:
        where.dueDate = { lt: now };
        if (!where.status) {
          where.status = { not: TaskStatus.DONE };
        }
        break;
      case TaskDueFilter.TODAY:
        where.dueDate = { gte: startOfToday, lte: endOfToday };
        break;
      case TaskDueFilter.NEXT_7_DAYS:
        where.dueDate = { gte: startOfToday, lte: sevenDaysAhead };
        break;
      case TaskDueFilter.NO_DUE_DATE:
        where.dueDate = null;
        break;
    }
  }

  private async assertActiveProject(projectId: string): Promise<void> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, archivedAt: true },
    });

    if (!project) {
      throw new BadRequestException('Selected project does not exist.');
    }

    if (project.archivedAt) {
      throw new BadRequestException('Cannot assign tasks to an archived project.');
    }
  }

  private async assertActiveAssignee(assigneeId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: assigneeId },
      select: { id: true, isActive: true },
    });

    if (!user) {
      throw new BadRequestException('Selected assignee does not exist.');
    }

    if (!user.isActive) {
      throw new BadRequestException('Selected assignee is inactive.');
    }
  }

  private async recordActivity(
    actorId: string,
    taskId: string,
    action: string,
    metadata: Prisma.InputJsonValue,
  ): Promise<void> {
    await this.prisma.activityLog.create({
      data: {
        actorId,
        entityType: 'Task',
        entityId: taskId,
        action,
        metadata,
      },
    });
  }
}
