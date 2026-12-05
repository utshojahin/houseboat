import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PriorityLevel, ProjectStatus, TaskStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';

describe('Dashboard & Reporting (e2e)', () => {
  let app: INestApplication<App>;

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    project: {
      count: jest.fn().mockResolvedValue(2),
      groupBy: jest.fn().mockResolvedValue([
        { status: ProjectStatus.IN_PRODUCTION, _count: { _all: 2 } },
      ]),
      findMany: jest.fn().mockResolvedValue([
        {
          id: '22222222-2222-4222-8222-222222222201',
          code: 'HB-204',
          title: 'North Pier Campaign',
          status: ProjectStatus.IN_PRODUCTION,
          priority: PriorityLevel.HIGH,
          owner: { id: '11111111-1111-4111-8111-111111111102', name: 'Maya Lin' },
          dueDate: new Date('2026-12-18T18:00:00.000Z'),
          milestones: [],
          _count: { tasks: 3 },
        },
      ]),
    },
    task: {
      count: jest.fn().mockResolvedValue(4),
      findMany: jest.fn().mockResolvedValue([
        {
          id: '44444444-4444-4444-8444-444444444401',
          title: 'Deliver 5.1 stem mix',
          status: TaskStatus.IN_PROGRESS,
          priority: PriorityLevel.HIGH,
          dueDate: new Date('2026-12-03T17:00:00.000Z'),
          projectId: '22222222-2222-4222-8222-222222222201',
          project: {
            id: '22222222-2222-4222-8222-222222222201',
            code: 'HB-204',
            title: 'North Pier Campaign',
          },
          assignee: { id: '11111111-1111-4111-8111-111111111103', name: 'Samira Patel' },
        },
      ]),
    },
    aISuggestion: {
      count: jest.fn().mockResolvedValue(1),
    },
    activityLog: {
      findMany: jest.fn().mockResolvedValue([]),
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

  it('requires authentication and returns calculated dashboard metrics', async () => {
    await request(app.getHttpServer()).get('/api/v1/dashboard').expect(401);

    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    const res = await memberAgent.get('/api/v1/dashboard').expect(200);
    expect(res.body.metrics.activeProjectsCount).toBe(2);
    expect(res.body.metrics.pendingSuggestionsCount).toBe(1);
    expect(res.body.activeProjects).toHaveLength(1);
    expect(res.body.projectsByStatus).toHaveLength(5);
  });
});
