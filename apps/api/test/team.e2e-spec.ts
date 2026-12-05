import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';
const ADMIN_ID = '11111111-1111-4111-8111-111111111101';
const MEMBER_ID = '11111111-1111-4111-8111-111111111103';

describe('Team & Access Management (e2e)', () => {
  let app: INestApplication<App>;

  const sampleMember = {
    id: MEMBER_ID,
    name: 'Samira Patel',
    email: 'member@houseboat.example',
    role: UserRole.TEAM_MEMBER,
    jobTitle: 'Lead Re-Recording Mixer',
    department: 'Post-Production Audio',
    isActive: true,
    createdAt: new Date('2026-11-10T09:00:00.000Z'),
    updatedAt: new Date('2026-12-01T09:00:00.000Z'),
    _count: { ownedProjects: 0, assignedTasks: 2 },
  };

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    user: {
      count: jest.fn().mockResolvedValue(1),
      findMany: jest.fn().mockResolvedValue([sampleMember]),
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id?: string; email?: string } }) => {
        if (where.email === 'newmember@houseboat.example') return Promise.resolve(null);
        if (where.id === MEMBER_ID) return Promise.resolve(sampleMember);
        if (where.id === ADMIN_ID) {
          return Promise.resolve({
            ...sampleMember,
            id: ADMIN_ID,
            name: 'Alex Mercer',
            email: 'admin@houseboat.example',
            role: UserRole.ADMIN,
          });
        }
        return Promise.resolve(null);
      }),
      create: jest.fn().mockResolvedValue({
        ...sampleMember,
        id: '11111111-1111-4111-8111-111111111199',
        name: 'Devon Brooks',
        email: 'newmember@houseboat.example',
      }),
      update: jest.fn().mockImplementation(({ where, data }: { where: { id: string }; data: Record<string, unknown> }) =>
        Promise.resolve({
          ...sampleMember,
          id: where.id,
          ...data,
        }),
      ),
    },
    activityLog: {
      create: jest.fn().mockResolvedValue({}),
    },
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.ENABLE_DEV_SEED = 'true';
    process.env.DEV_SEED_PASSWORD = TEST_DEV_PASSWORD;
    process.env.JWT_ACCESS_SECRET = 'e2e-test-jwt-secret-with-safe-length-1234';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires authentication and protects admin-only team routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/team').expect(401);

    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await memberAgent.get('/api/v1/team').expect(200);
    await memberAgent.get('/api/v1/team/me').expect(200);

    // Self-profile update allowed for profile fields only
    await memberAgent
      .patch('/api/v1/team/me')
      .send({ jobTitle: 'Senior Audio Mixer' })
      .expect(200);

    // Mass assignment of role/isActive rejected on /team/me
    await memberAgent
      .patch('/api/v1/team/me')
      .send({ role: UserRole.ADMIN })
      .expect(400);

    // Admin actions blocked for Team Member and Manager
    await memberAgent
      .post('/api/v1/team')
      .send({
        name: 'Devon Brooks',
        email: 'newmember@houseboat.example',
        password: TEST_DEV_PASSWORD,
      })
      .expect(403);

    await memberAgent
      .patch(`/api/v1/team/${MEMBER_ID}`)
      .send({ role: UserRole.MANAGER })
      .expect(403);

    const managerAgent = request.agent(app.getHttpServer());
    await managerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'producer@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await managerAgent
      .patch(`/api/v1/team/${MEMBER_ID}`)
      .send({ isActive: false })
      .expect(403);
  });

  it('allows Admin to create members, assign roles, and deactivate accounts without exposing passwordHash', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: 'admin@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    const createRes = await adminAgent
      .post('/api/v1/team')
      .send({
        name: 'Devon Brooks',
        email: 'newmember@houseboat.example',
        password: TEST_DEV_PASSWORD,
        role: UserRole.TEAM_MEMBER,
        jobTitle: 'DIT',
        department: 'Camera',
      })
      .expect(201);

    expect(createRes.body.member.email).toBe('newmember@houseboat.example');
    expect(createRes.body.member.passwordHash).toBeUndefined();

    const patchRes = await adminAgent
      .patch(`/api/v1/team/${MEMBER_ID}`)
      .send({ role: UserRole.MANAGER, isActive: false })
      .expect(200);

    expect(patchRes.body.member.role).toBe(UserRole.MANAGER);
    expect(patchRes.body.member.isActive).toBe(false);
  });
});
