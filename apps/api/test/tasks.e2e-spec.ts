import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PriorityLevel, TaskStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';
const PROJECT_ID = '22222222-2222-4222-8222-222222222201';
const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const MEMBER_ID = '11111111-1111-4111-8111-111111111103';
const OWN_TASK_ID = '44444444-4444-4444-8444-444444444401';
const OTHER_TASK_ID = '44444444-4444-4444-8444-444444444402';

describe('Tasks & Assignments (e2e)', () => {
  let app: INestApplication<App>;

  const sampleOwnTask = {
    id: OWN_TASK_ID,
    projectId: PROJECT_ID,
    title: 'Deliver final 5.1 stem mix',
    description: 'Broadcast export',
    status: TaskStatus.IN_PROGRESS,
    priority: PriorityLevel.HIGH,
    assigneeId: MEMBER_ID,
    createdById: MANAGER_ID,
    dueDate: new Date('2026-12-01T17:00:00.000Z'),
    createdAt: new Date('2026-11-20T10:00:00.000Z'),
    updatedAt: new Date('2026-12-01T10:00:00.000Z'),
    archivedAt: null,
    project: { id: PROJECT_ID, code: 'HB-207', title: 'Coastal Grid Documentary', status: 'POST_PRODUCTION' },
    assignee: { id: MEMBER_ID, name: 'Samira Patel', email: 'member@houseboat.example', role: 'TEAM_MEMBER', jobTitle: 'Lead Mixer' },
    createdBy: { id: MANAGER_ID, name: 'Maya Lin', email: 'producer@houseboat.example', role: 'MANAGER', jobTitle: 'Producer' },
  };

  const sampleOtherTask = {
    ...sampleOwnTask,
    id: OTHER_TASK_ID,
    title: 'Confirm harbor permit',
    assigneeId: MANAGER_ID,
    assignee: { id: MANAGER_ID, name: 'Maya Lin', email: 'producer@houseboat.example', role: 'MANAGER', jobTitle: 'Producer' },
  };

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    project: {
      findUnique: jest.fn().mockResolvedValue({ id: PROJECT_ID, archivedAt: null }),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue({ id: MEMBER_ID, isActive: true }),
    },
    task: {
      count: jest.fn().mockResolvedValue(2),
      findMany: jest.fn().mockResolvedValue([sampleOwnTask, sampleOtherTask]),
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === OWN_TASK_ID) return Promise.resolve(sampleOwnTask);
        if (where.id === OTHER_TASK_ID) return Promise.resolve(sampleOtherTask);
        return Promise.resolve(null);
      }),
      create: jest.fn().mockResolvedValue(sampleOwnTask),
      update: jest.fn().mockResolvedValue({ ...sampleOwnTask, status: TaskStatus.DONE }),
    },
    activityLog: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([
        {
          id: '88888888-8888-4888-8888-888888888811',
          entityType: 'Task',
          entityId: OWN_TASK_ID,
          action: 'TASK_CREATED',
          metadata: { title: sampleOwnTask.title },
          createdAt: new Date('2026-11-20T10:00:00.000Z'),
          actor: { id: MANAGER_ID, name: 'Maya Lin', role: 'MANAGER' },
        },
      ]),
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

  it('requires authentication and validates UUIDs on task routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/tasks').expect(401);

    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await memberAgent.get('/api/v1/tasks/not-a-uuid').expect(400);
  });

  it('enforces Team Member task permissions (status on own task ok, create/archive/foreign task/restricted fields blocked)', async () => {
    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    const listRes = await memberAgent.get('/api/v1/tasks').expect(200);
    expect(listRes.body.items).toHaveLength(2);
    expect(listRes.body.items[0].isOverdue).toBe(true);

    // Cannot create or archive tasks
    await memberAgent
      .post('/api/v1/tasks')
      .send({ projectId: PROJECT_ID, title: 'Unauthorized Task' })
      .expect(403);
    await memberAgent.post(`/api/v1/tasks/${OWN_TASK_ID}/archive`).expect(403);

    // Cannot update someone else's task
    await memberAgent
      .patch(`/api/v1/tasks/${OTHER_TASK_ID}`)
      .send({ status: TaskStatus.DONE })
      .expect(403);

    // Cannot change restricted fields on own task
    await memberAgent
      .patch(`/api/v1/tasks/${OWN_TASK_ID}`)
      .send({ priority: PriorityLevel.URGENT })
      .expect(403);

    // Can update status on own task
    const okRes = await memberAgent
      .patch(`/api/v1/tasks/${OWN_TASK_ID}`)
      .send({ status: TaskStatus.DONE })
      .expect(200);
    expect(okRes.body.task.status).toBe(TaskStatus.DONE);
  });

  it('allows Manager/Producer to create, inspect activity, update, archive, and restore tasks', async () => {
    const managerAgent = request.agent(app.getHttpServer());
    await managerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'producer@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await managerAgent
      .post('/api/v1/tasks')
      .send({ projectId: PROJECT_ID, title: 'A' })
      .expect(400);

    await managerAgent
      .post('/api/v1/tasks')
      .send({
        projectId: PROJECT_ID,
        title: 'Create shot list',
        priority: PriorityLevel.HIGH,
        assigneeId: MEMBER_ID,
      })
      .expect(201);

    const detailRes = await managerAgent.get(`/api/v1/tasks/${OWN_TASK_ID}`).expect(200);
    expect(detailRes.body.activity).toHaveLength(1);

    await managerAgent
      .patch(`/api/v1/tasks/${OWN_TASK_ID}`)
      .send({ priority: PriorityLevel.URGENT, assigneeId: MEMBER_ID })
      .expect(200);

    await managerAgent.post(`/api/v1/tasks/${OWN_TASK_ID}/archive`).expect(200);
    await managerAgent.post(`/api/v1/tasks/${OWN_TASK_ID}/restore`).expect(200);
  });
});
