import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MilestoneStatus, PriorityLevel, ProjectStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';
const PROJECT_ID = '22222222-2222-4222-8222-222222222201';
const MILESTONE_ID = '33333333-3333-4333-8333-333333333301';
const OWNER_ID = '11111111-1111-4111-8111-111111111102';

describe('Projects & Milestones (e2e)', () => {
  let app: INestApplication<App>;

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    user: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: OWNER_ID,
          name: 'Maya Lin',
          email: 'producer@houseboat.example',
          role: 'MANAGER',
          jobTitle: 'Senior Line Producer',
          department: 'Commercial Unit',
        },
      ]),
      findUnique: jest.fn().mockResolvedValue({ id: OWNER_ID, isActive: true }),
    },
    project: {
      count: jest.fn().mockResolvedValue(1),
      findMany: jest.fn().mockResolvedValue([
        {
          id: PROJECT_ID,
          code: 'HB-204',
          title: 'North Pier Autumn Campaign Film',
          description: 'Synthetic production',
          status: ProjectStatus.IN_PRODUCTION,
          priority: PriorityLevel.HIGH,
          ownerId: OWNER_ID,
          owner: {
            id: OWNER_ID,
            name: 'Maya Lin',
            email: 'producer@houseboat.example',
            role: 'MANAGER',
            jobTitle: 'Senior Line Producer',
            department: 'Commercial Unit',
          },
          startDate: new Date('2026-11-10T09:00:00.000Z'),
          dueDate: new Date('2026-12-18T18:00:00.000Z'),
          createdAt: new Date('2026-11-10T09:00:00.000Z'),
          updatedAt: new Date('2026-12-01T09:00:00.000Z'),
          archivedAt: null,
          milestones: [{ id: MILESTONE_ID, status: MilestoneStatus.IN_PROGRESS }],
          _count: { tasks: 2, documents: 1 },
        },
      ]),
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id?: string; code?: string } }) => {
        if (where.code) return Promise.resolve(null);
        if (where.id === PROJECT_ID) {
          return Promise.resolve({
            id: PROJECT_ID,
            code: 'HB-204',
            title: 'North Pier Autumn Campaign Film',
            description: 'Synthetic production',
            status: ProjectStatus.IN_PRODUCTION,
            priority: PriorityLevel.HIGH,
            ownerId: OWNER_ID,
            owner: {
              id: OWNER_ID,
              name: 'Maya Lin',
              email: 'producer@houseboat.example',
              role: 'MANAGER',
              jobTitle: 'Senior Line Producer',
              department: 'Commercial Unit',
            },
            startDate: new Date('2026-11-10T09:00:00.000Z'),
            dueDate: new Date('2026-12-18T18:00:00.000Z'),
            createdAt: new Date('2026-11-10T09:00:00.000Z'),
            updatedAt: new Date('2026-12-01T09:00:00.000Z'),
            archivedAt: null,
            milestones: [
              {
                id: MILESTONE_ID,
                projectId: PROJECT_ID,
                title: 'Principal Shoot Wrap',
                description: 'Wrap shoot',
                dueDate: new Date('2026-12-08T18:00:00.000Z'),
                status: MilestoneStatus.IN_PROGRESS,
                sortOrder: 1,
                createdAt: new Date('2026-11-10T09:00:00.000Z'),
                updatedAt: new Date('2026-11-10T09:00:00.000Z'),
              },
            ],
            tasks: [],
            _count: { tasks: 2, documents: 1, milestones: 1 },
          });
        }
        return Promise.resolve(null);
      }),
      create: jest.fn().mockResolvedValue({
        id: PROJECT_ID,
        code: 'HB-305',
        title: 'New Synthetic Spot',
        description: null,
        status: ProjectStatus.PRE_PRODUCTION,
        priority: PriorityLevel.MEDIUM,
        ownerId: OWNER_ID,
        owner: { id: OWNER_ID, name: 'Maya Lin' },
        milestones: [],
      }),
      update: jest.fn().mockResolvedValue({
        id: PROJECT_ID,
        code: 'HB-204',
        title: 'Updated Production Title',
        status: ProjectStatus.POST_PRODUCTION,
        priority: PriorityLevel.HIGH,
        ownerId: OWNER_ID,
        owner: { id: OWNER_ID, name: 'Maya Lin' },
        milestones: [],
        archivedAt: null,
      }),
    },
    milestone: {
      create: jest.fn().mockResolvedValue({
        id: MILESTONE_ID,
        projectId: PROJECT_ID,
        title: 'Picture Lock',
        status: MilestoneStatus.PLANNED,
        sortOrder: 2,
      }),
      findFirst: jest.fn().mockResolvedValue({
        id: MILESTONE_ID,
        projectId: PROJECT_ID,
        title: 'Principal Shoot Wrap',
      }),
      update: jest.fn().mockResolvedValue({
        id: MILESTONE_ID,
        projectId: PROJECT_ID,
        title: 'Principal Shoot Wrap',
        status: MilestoneStatus.COMPLETED,
      }),
      delete: jest.fn().mockResolvedValue({ id: MILESTONE_ID }),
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

  it('requires authentication for project routes and validates UUIDs', async () => {
    await request(app.getHttpServer()).get('/api/v1/projects').expect(401);

    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await memberAgent.get('/api/v1/projects/not-a-uuid').expect(400);
  });

  it('allows Team Members to read projects but blocks project/milestone mutations with 403', async () => {
    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    const listRes = await memberAgent.get('/api/v1/projects').expect(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.pagination.total).toBe(1);

    await memberAgent.get(`/api/v1/projects/${PROJECT_ID}`).expect(200);

    await memberAgent
      .post('/api/v1/projects')
      .send({ title: 'Unauthorized Create' })
      .expect(403);

    await memberAgent
      .patch(`/api/v1/projects/${PROJECT_ID}`)
      .send({ title: 'Unauthorized Edit' })
      .expect(403);

    await memberAgent.post(`/api/v1/projects/${PROJECT_ID}/archive`).expect(403);

    await memberAgent
      .post(`/api/v1/projects/${PROJECT_ID}/milestones`)
      .send({ title: 'Unauthorized Milestone' })
      .expect(403);
  });

  it('allows Manager/Producer to create, validate, update, archive, and manage milestones', async () => {
    const managerAgent = request.agent(app.getHttpServer());
    await managerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'producer@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    // Invalid DTO (title too short + unexpected property)
    await managerAgent
      .post('/api/v1/projects')
      .send({ title: 'A', unexpected: true })
      .expect(400);

    const createRes = await managerAgent
      .post('/api/v1/projects')
      .send({
        code: 'hb-305',
        title: 'New Synthetic Spot',
        priority: PriorityLevel.MEDIUM,
      })
      .expect(201);
    expect(createRes.body.project.code).toBe('HB-305');

    await managerAgent
      .patch(`/api/v1/projects/${PROJECT_ID}`)
      .send({ title: 'Updated Production Title', status: ProjectStatus.POST_PRODUCTION })
      .expect(200);

    await managerAgent.post(`/api/v1/projects/${PROJECT_ID}/archive`).expect(200);
    await managerAgent.post(`/api/v1/projects/${PROJECT_ID}/restore`).expect(200);

    await managerAgent
      .post(`/api/v1/projects/${PROJECT_ID}/milestones`)
      .send({ title: 'Picture Lock', status: MilestoneStatus.PLANNED })
      .expect(201);

    await managerAgent
      .patch(`/api/v1/projects/${PROJECT_ID}/milestones/${MILESTONE_ID}`)
      .send({ status: MilestoneStatus.COMPLETED })
      .expect(200);

    await managerAgent
      .delete(`/api/v1/projects/${PROJECT_ID}/milestones/${MILESTONE_ID}`)
      .expect(200);
  });
});
