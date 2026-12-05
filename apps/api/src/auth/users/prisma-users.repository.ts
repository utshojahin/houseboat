import { Injectable } from '@nestjs/common';
import type { User as PrismaUser } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { Role } from '../roles.config';
import type { UserRecord, UsersRepository } from './users.repository';

function mapPrismaRole(role: PrismaUser['role']): Role {
  switch (role) {
    case 'ADMIN':
      return Role.ADMIN;
    case 'MANAGER':
      return Role.MANAGER;
    default:
      return Role.TEAM_MEMBER;
  }
}

function toUserRecord(user: PrismaUser): UserRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    role: mapPrismaRole(user.role),
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

@Injectable()
export class PrismaUsersRepository implements UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const found = await this.prisma.user.findUnique({
      where: { email: normalized },
    });
    return found ? toUserRecord(found) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const found = await this.prisma.user.findUnique({
      where: { id },
    });
    return found ? toUserRecord(found) : null;
  }
}
