import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { loadEnvironment } from '../../config/env.config';
import { Role } from '../roles.config';
import type { UserRecord, UsersRepository } from './users.repository';

@Injectable()
export class InMemoryUsersRepository implements UsersRepository, OnModuleInit {
  private readonly logger = new Logger(InMemoryUsersRepository.name);
  private readonly users = new Map<string, UserRecord>();

  async onModuleInit(): Promise<void> {
    const env = loadEnvironment();
    if (!env.enableDevSeed) {
      return;
    }

    const passwordHash = await bcrypt.hash(env.devSeedPassword, 10);
    const now = new Date().toISOString();

    const syntheticAccounts: UserRecord[] = [
      {
        id: '11111111-1111-4111-8111-111111111101',
        name: 'Alex Mercer',
        email: 'admin@houseboat.example',
        passwordHash,
        role: Role.ADMIN,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        name: 'Maya Lin',
        email: 'producer@houseboat.example',
        passwordHash,
        role: Role.MANAGER,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111103',
        name: 'Samira Patel',
        email: 'member@houseboat.example',
        passwordHash,
        role: Role.TEAM_MEMBER,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111104',
        name: 'Nadia Kowalski',
        email: 'inactive@houseboat.example',
        passwordHash,
        role: Role.TEAM_MEMBER,
        isActive: false,
        createdAt: now,
        updatedAt: now,
      },
    ];

    for (const account of syntheticAccounts) {
      this.users.set(account.id, account);
    }

    this.logger.log(
      `Seeded ${syntheticAccounts.length} synthetic local-dev accounts (${env.nodeEnv} mode).`,
    );
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === normalized) {
        return user;
      }
    }
    return null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }
}
