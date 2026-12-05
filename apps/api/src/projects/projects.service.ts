import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MilestoneStatus,
  PriorityLevel,
  Prisma,
  ProjectStatus,
} from '@prisma/client';
import type { AuthenticatedUser } from '../auth/roles.config';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateMilestoneDto } from './dto/create-milestone.dto';
import type { CreateProjectDto } from './dto/create-project.dto';
import type { ListProjectsQueryDto } from './dto/list-projects.query.dto';
import type { UpdateMilestoneDto } from './dto/update-milestone.dto';
import type { UpdateProjectDto } from './dto/update-project.dto';

const OWNER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  jobTitle: true,
  department: true,
} as const;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async listOwners() {
    const owners = await this.prisma.user.findMany({
      where: { isActive: true },
      select: OWNER_SELECT,
      orderBy: [{ name: 'asc' }],
    });
    return { items: owners };
  }

  async listProjects(query: ListProjectsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.ProjectWhereInput = {};

    if (query.status) {
      where.status = query.status;
    } else if (!query.includeArchived) {
      where.archivedAt = null;
      where.status = { not: ProjectStatus.ARCHIVED };
    }

    if (query.priority) {
      where.priority = query.priority;
    }

    if (query.ownerId) {
      where.ownerId = query.ownerId;
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { owner: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    const [total, projects] = await Promise.all([
      this.prisma.project.count({ where }),
      this.prisma.project.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ archivedAt: 'asc' }, { dueDate: 'asc' }, { updatedAt: 'desc' }],
        include: {
          owner: { select: OWNER_SELECT },
          milestones: {
            select: { id: true, status: true },
          },
          _count: {
            select: {
              tasks: { where: { archivedAt: null } },
              documents: { where: { archivedAt: null } },
            },
          },
        },
      }),
    ]);

    const items = projects.map((project) => {
      const totalMilestones = project.milestones.length;
      const completedMilestones = project.milestones.filter(
        (m) => m.status === MilestoneStatus.COMPLETED,
      ).length;

      return {
        id: project.id,
        code: project.code,
        title: project.title,
        description: project.description,
        status: project.status,
        priority: project.priority,
        ownerId: project.ownerId,
        owner: project.owner,
        startDate: project.startDate,
        dueDate: project.dueDate,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        archivedAt: project.archivedAt,
        milestoneSummary: {
          total: totalMilestones,
          completed: completedMilestones,
        },
        tasksCount: project._count.tasks,
        documentsCount: project._count.documents,
      };
    });

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getProjectById(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        owner: { select: OWNER_SELECT },
        milestones: {
          orderBy: [{ sortOrder: 'asc' }, { dueDate: 'asc' }, { createdAt: 'asc' }],
        },
        tasks: {
          where: { archivedAt: null },
          orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
          take: 10,
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            dueDate: true,
            assignee: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: {
            tasks: { where: { archivedAt: null } },
            documents: { where: { archivedAt: null } },
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found.');
    }

    return {
      project: {
        ...project,
        tasksCount: project._count.tasks,
        documentsCount: project._count.documents,
      },
    };
  }

  async createProject(dto: CreateProjectDto, actor: AuthenticatedUser) {
    const ownerId = dto.ownerId ?? actor.id;
    await this.assertActiveOwner(ownerId);

    const startDate = dto.startDate ? new Date(dto.startDate) : null;
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
    this.assertValidDateRange(startDate, dueDate);

    if (dto.code) {
      const existingCode = await this.prisma.project.findUnique({
        where: { code: dto.code },
        select: { id: true },
      });
      if (existingCode) {
        throw new ConflictException(`Project code "${dto.code}" is already in use.`);
      }
    }

    const status = dto.status ?? ProjectStatus.PRE_PRODUCTION;
    const archivedAt = status === ProjectStatus.ARCHIVED ? new Date() : null;

    const project = await this.prisma.project.create({
      data: {
        code: dto.code ?? null,
        title: dto.title,
        description: dto.description ?? null,
        status,
        priority: dto.priority ?? PriorityLevel.MEDIUM,
        ownerId,
        startDate,
        dueDate,
        archivedAt,
      },
      include: {
        owner: { select: OWNER_SELECT },
        milestones: true,
      },
    });

    await this.recordActivity(actor.id, 'Project', project.id, 'PROJECT_CREATED', {
      title: project.title,
      code: project.code,
      status: project.status,
    });

    return { project };
  }

  async updateProject(id: string, dto: UpdateProjectDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.project.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Project not found.');
    }

    if (dto.ownerId !== undefined) {
      await this.assertActiveOwner(dto.ownerId);
    }

    if (dto.code !== undefined && dto.code !== null && dto.code !== existing.code) {
      const duplicate = await this.prisma.project.findUnique({
        where: { code: dto.code },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException(`Project code "${dto.code}" is already in use.`);
      }
    }

    const nextStartDate =
      dto.startDate === undefined
        ? existing.startDate
        : dto.startDate === null
          ? null
          : new Date(dto.startDate);
    const nextDueDate =
      dto.dueDate === undefined
        ? existing.dueDate
        : dto.dueDate === null
          ? null
          : new Date(dto.dueDate);

    this.assertValidDateRange(nextStartDate, nextDueDate);

    let nextArchivedAt = existing.archivedAt;
    if (dto.status === ProjectStatus.ARCHIVED && !existing.archivedAt) {
      nextArchivedAt = new Date();
    } else if (
      dto.status !== undefined &&
      dto.status !== ProjectStatus.ARCHIVED &&
      existing.archivedAt
    ) {
      nextArchivedAt = null;
    }

    const project = await this.prisma.project.update({
      where: { id },
      data: {
        ...(dto.code !== undefined ? { code: dto.code } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
        ...(dto.startDate !== undefined ? { startDate: nextStartDate } : {}),
        ...(dto.dueDate !== undefined ? { dueDate: nextDueDate } : {}),
        archivedAt: nextArchivedAt,
      },
      include: {
        owner: { select: OWNER_SELECT },
        milestones: {
          orderBy: [{ sortOrder: 'asc' }, { dueDate: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    await this.recordActivity(actor.id, 'Project', project.id, 'PROJECT_UPDATED', {
      status: project.status,
      priority: project.priority,
    });

    return { project };
  }

  async archiveProject(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.project.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Project not found.');
    }

    const project = await this.prisma.project.update({
      where: { id },
      data: {
        status: ProjectStatus.ARCHIVED,
        archivedAt: existing.archivedAt ?? new Date(),
      },
      include: {
        owner: { select: OWNER_SELECT },
      },
    });

    await this.recordActivity(actor.id, 'Project', project.id, 'PROJECT_ARCHIVED', {
      title: project.title,
    });

    return { project };
  }

  async restoreProject(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.project.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Project not found.');
    }

    const nextStatus =
      existing.status === ProjectStatus.ARCHIVED
        ? ProjectStatus.PRE_PRODUCTION
        : existing.status;

    const project = await this.prisma.project.update({
      where: { id },
      data: {
        status: nextStatus,
        archivedAt: null,
      },
      include: {
        owner: { select: OWNER_SELECT },
      },
    });

    await this.recordActivity(actor.id, 'Project', project.id, 'PROJECT_RESTORED', {
      title: project.title,
      status: project.status,
    });

    return { project };
  }

  async createMilestone(
    projectId: string,
    dto: CreateMilestoneDto,
    actor: AuthenticatedUser,
  ) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, _count: { select: { milestones: true } } },
    });
    if (!project) {
      throw new NotFoundException('Project not found.');
    }

    const milestone = await this.prisma.milestone.create({
      data: {
        projectId,
        title: dto.title,
        description: dto.description ?? null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        status: dto.status ?? MilestoneStatus.PLANNED,
        sortOrder: dto.sortOrder ?? project._count.milestones + 1,
      },
    });

    await this.recordActivity(actor.id, 'Milestone', milestone.id, 'MILESTONE_CREATED', {
      projectId,
      title: milestone.title,
    });

    return { milestone };
  }

  async updateMilestone(
    projectId: string,
    milestoneId: string,
    dto: UpdateMilestoneDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.milestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!existing) {
      throw new NotFoundException('Milestone not found for this project.');
    }

    const milestone = await this.prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate === null ? null : new Date(dto.dueDate) }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });

    await this.recordActivity(actor.id, 'Milestone', milestone.id, 'MILESTONE_UPDATED', {
      projectId,
      status: milestone.status,
    });

    return { milestone };
  }

  async deleteMilestone(
    projectId: string,
    milestoneId: string,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.milestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!existing) {
      throw new NotFoundException('Milestone not found for this project.');
    }

    await this.prisma.milestone.delete({ where: { id: milestoneId } });

    await this.recordActivity(actor.id, 'Milestone', milestoneId, 'MILESTONE_DELETED', {
      projectId,
      title: existing.title,
    });

    return { ok: true };
  }

  private async assertActiveOwner(ownerId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { id: true, isActive: true },
    });

    if (!user) {
      throw new BadRequestException('Selected project owner does not exist.');
    }

    if (!user.isActive) {
      throw new BadRequestException('Selected project owner is inactive.');
    }
  }

  private assertValidDateRange(startDate: Date | null, dueDate: Date | null): void {
    if (startDate && dueDate && dueDate.getTime() < startDate.getTime()) {
      throw new BadRequestException('Due date must be on or after the start date.');
    }
  }

  private async recordActivity(
    actorId: string,
    entityType: string,
    entityId: string,
    action: string,
    metadata: Prisma.InputJsonValue,
  ): Promise<void> {
    await this.prisma.activityLog.create({
      data: {
        actorId,
        entityType,
        entityId,
        action,
        metadata,
      },
    });
  }
}
