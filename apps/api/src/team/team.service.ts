import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { getRoleLabel, Role, type AuthenticatedUser } from '../auth/roles.config';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateTeamMemberDto } from './dto/create-team-member.dto';
import type { ListTeamQueryDto } from './dto/list-team.query.dto';
import type {
  UpdateProfileDto,
  UpdateTeamMemberDto,
} from './dto/update-team-member.dto';

const TEAM_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  jobTitle: true,
  department: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      ownedProjects: { where: { archivedAt: null } },
      assignedTasks: { where: { archivedAt: null } },
    },
  },
} as const;

function mapDbRoleToAppRole(role: UserRole): Role {
  switch (role) {
    case UserRole.ADMIN:
      return Role.ADMIN;
    case UserRole.MANAGER:
      return Role.MANAGER;
    default:
      return Role.TEAM_MEMBER;
  }
}

@Injectable()
export class TeamService {
  constructor(private readonly prisma: PrismaService) {}

  async listMembers(query: ListTeamQueryDto, actor: AuthenticatedUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {};

    // Team members only view active studio colleagues; Admins/Managers can inspect inactive accounts too.
    if (actor.role === Role.TEAM_MEMBER) {
      where.isActive = true;
    } else if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.role) {
      where.role = query.role;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { jobTitle: { contains: query.search, mode: 'insensitive' } },
        { department: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        select: TEAM_PUBLIC_SELECT,
      }),
    ]);

    return {
      items: users.map((u) => this.toTeamMemberDto(u)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getMyProfile(actor: AuthenticatedUser) {
    const user = await this.prisma.user.findUnique({
      where: { id: actor.id },
      select: TEAM_PUBLIC_SELECT,
    });

    if (!user) {
      throw new NotFoundException('Profile not found.');
    }

    return { member: this.toTeamMemberDto(user) };
  }

  async updateMyProfile(dto: UpdateProfileDto, actor: AuthenticatedUser) {
    const updated = await this.prisma.user.update({
      where: { id: actor.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.jobTitle !== undefined ? { jobTitle: dto.jobTitle } : {}),
        ...(dto.department !== undefined ? { department: dto.department } : {}),
      },
      select: TEAM_PUBLIC_SELECT,
    });

    await this.recordActivity(actor.id, actor.id, 'USER_PROFILE_UPDATED', {
      selfUpdate: true,
    });

    return { member: this.toTeamMemberDto(updated) };
  }

  async createMember(dto: CreateTeamMemberDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const created = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        passwordHash,
        role: dto.role ?? UserRole.TEAM_MEMBER,
        jobTitle: dto.jobTitle ?? null,
        department: dto.department ?? null,
        isActive: dto.isActive ?? true,
      },
      select: TEAM_PUBLIC_SELECT,
    });

    await this.recordActivity(actor.id, created.id, 'USER_CREATED', {
      email: created.email,
      role: created.role,
      isActive: created.isActive,
    });

    return { member: this.toTeamMemberDto(created) };
  }

  async updateMember(
    id: string,
    dto: UpdateTeamMemberDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        isActive: true,
      },
    });
    if (!existing) {
      throw new NotFoundException('Team member not found.');
    }

    if (id === actor.id && dto.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own account.');
    }

    const removingAdminPrivilege =
      existing.role === UserRole.ADMIN &&
      existing.isActive &&
      ((dto.role !== undefined && dto.role !== UserRole.ADMIN) ||
        dto.isActive === false);

    if (removingAdminPrivilege) {
      const otherActiveAdmins = await this.prisma.user.count({
        where: {
          role: UserRole.ADMIN,
          isActive: true,
          id: { not: id },
        },
      });
      if (otherActiveAdmins === 0) {
        throw new BadRequestException(
          'At least one active administrator account must remain active.',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.jobTitle !== undefined ? { jobTitle: dto.jobTitle } : {}),
        ...(dto.department !== undefined ? { department: dto.department } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      select: TEAM_PUBLIC_SELECT,
    });

    if (dto.role !== undefined && dto.role !== existing.role) {
      await this.recordActivity(actor.id, id, 'USER_ROLE_CHANGED', {
        fromRole: existing.role,
        toRole: dto.role,
      });
    }

    if (dto.isActive !== undefined && dto.isActive !== existing.isActive) {
      await this.recordActivity(
        actor.id,
        id,
        dto.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        { isActive: dto.isActive },
      );
    }

    if (
      dto.name !== undefined ||
      dto.jobTitle !== undefined ||
      dto.department !== undefined
    ) {
      await this.recordActivity(actor.id, id, 'USER_PROFILE_UPDATED', {
        selfUpdate: id === actor.id,
      });
    }

    return { member: this.toTeamMemberDto(updated) };
  }

  private toTeamMemberDto(user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    jobTitle: string | null;
    department: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count: {
      ownedProjects: number;
      assignedTasks: number;
    };
  }) {
    const appRole = mapDbRoleToAppRole(user.role);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      roleLabel: getRoleLabel(appRole),
      jobTitle: user.jobTitle,
      department: user.department,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      ownedProjectsCount: user._count.ownedProjects,
      assignedTasksCount: user._count.assignedTasks,
    };
  }

  private async recordActivity(
    actorId: string,
    targetUserId: string,
    action: string,
    metadata: Prisma.InputJsonValue,
  ): Promise<void> {
    await this.prisma.activityLog.create({
      data: {
        actorId,
        entityType: 'User',
        entityId: targetUserId,
        action,
        metadata,
      },
    });
  }
}
