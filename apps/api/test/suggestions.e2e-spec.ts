import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';
const JOB_ID = '66666666-6666-4666-8666-666666666601';
const SUGGESTION_ID = '77777777-7777-4777-8777-777777777701';
const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const PROJECT_ID = '88888888-8888-4888-8888-888888888801';

const proposedProject = {
  title: 'Harbor Launch Campaign',
  priority: 'HIGH',
  summary: 'A 60-second synthetic harbor launch spot with two social cutdowns.',
  clientRequirements: ['Delivery before the seasonal window'],
  objectives: ['Raise awareness of the new marina'],
  deliverables: ['60s hero film'],
  assumptions: ['Client supplies licensed score'],
  risks: ['Tight post-production timeline'],
  sourceName: 'marina-brief.txt',
};

const proposedTasks = {
  milestones: [{ title: 'Script approval' }],
  tasks: [{ title: 'Write shooting script', priority: 'HIGH' }],
};

describe('AI Suggestion Review and Approval (e2e)', () => {
  let app: INestApplication<App>;
  let suggestion: Record<string, unknown>;

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    aISuggestion: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    activityLog: { create: jest.fn().mockResolvedValue({}) },
    user: {
      findUnique: jest.fn().mockResolvedValue({ id: MANAGER_ID, isActive: true }),
    },
    project: {
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === PROJECT_ID
            ? { id: PROJECT_ID, archivedAt: null, _count: { milestones: 0 } }
            : null,
        ),
      ),
      create: jest
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: PROJECT_ID, ...data }),
        ),
      delete: jest.fn().mockResolvedValue({}),
    },
    milestone: {
      create: jest.fn().mockResolvedValue({ id: 'milestone-1' }),
    },
    task: {
      create: jest.fn().mockResolvedValue({ id: 'task-1', projectId: PROJECT_ID }),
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

  beforeEach(() => {
    jest.clearAllMocks();
    suggestion = {
      id: SUGGESTION_ID,
      aiJobId: JOB_ID,
      reviewStatus: 'PENDING',
      proposedProject,
      proposedTasks,
      reviewedById: null,
      reviewedAt: null,
      reviewNotes: null,
      approvedProjectId: null,
    };

    mockPrisma.aISuggestion.findUnique.mockImplementation(() =>
      Promise.resolve({ ...suggestion }),
    );
    mockPrisma.aISuggestion.findMany.mockResolvedValue([
      {
        ...suggestion,
        aiJob: {
          id: JOB_ID,
          sourceName: 'marina-brief.txt',
          status: 'COMPLETED',
          createdAt: new Date().toISOString(),
          submittedBy: { id: MANAGER_ID, name: 'Maya Lin', email: 'producer@houseboat.example' },
        },
        reviewedBy: null,
      },
    ]);
    mockPrisma.aISuggestion.updateMany.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => {
        if (suggestion.reviewStatus !== 'PENDING') {
          return Promise.resolve({ count: 0 });
        }
        Object.assign(suggestion, data);
        return Promise.resolve({ count: 1 });
      },
    );
    mockPrisma.aISuggestion.update.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(suggestion, data);
        return Promise.resolve({ ...suggestion });
      },
    );
    mockPrisma.project.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: PROJECT_ID, ...data }),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  async function loginAs(email: string) {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/login')
      .send({ email, password: TEST_DEV_PASSWORD })
      .expect(200);
    return agent;
  }

  it('blocks unauthenticated and Team Member access to suggestion review', async () => {
    await request(app.getHttpServer()).get('/api/v1/suggestions').expect(401);

    const memberAgent = await loginAs('member@houseboat.example');
    await memberAgent.get('/api/v1/suggestions').expect(403);
    await memberAgent.post(`/api/v1/suggestions/${SUGGESTION_ID}/approve`).send({}).expect(403);
    await memberAgent.post(`/api/v1/suggestions/${SUGGESTION_ID}/reject`).send({}).expect(403);
  });

  it('lists pending suggestions for a manager', async () => {
    const managerAgent = await loginAs('producer@houseboat.example');
    const res = await managerAgent
      .get('/api/v1/suggestions?status=PENDING')
      .expect(200);

    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items[0].id).toBe(SUGGESTION_ID);
    expect(mockPrisma.aISuggestion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { reviewStatus: 'PENDING' } }),
    );
  });

  it('creates a project and tasks only after explicit approval, and blocks duplicate approval', async () => {
    const managerAgent = await loginAs('producer@houseboat.example');

    const approveRes = await managerAgent
      .post(`/api/v1/suggestions/${SUGGESTION_ID}/approve`)
      .send({ projectTitle: 'Harbor Launch (edited)', notes: 'Approved by producer' })
      .expect(200);

    expect(approveRes.body.project.id).toBe(PROJECT_ID);
    expect(mockPrisma.project.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.project.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ title: 'Harbor Launch (edited)', ownerId: MANAGER_ID }),
      }),
    );
    expect(mockPrisma.milestone.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.task.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'AI_SUGGESTION_APPROVED' }),
      }),
    );

    // Duplicate approval must be rejected and must not create a second project.
    await managerAgent
      .post(`/api/v1/suggestions/${SUGGESTION_ID}/approve`)
      .send({})
      .expect(409);
    expect(mockPrisma.project.create).toHaveBeenCalledTimes(1);
  });

  it('rejects a suggestion and blocks duplicate rejection', async () => {
    const managerAgent = await loginAs('producer@houseboat.example');

    const rejectRes = await managerAgent
      .post(`/api/v1/suggestions/${SUGGESTION_ID}/reject`)
      .send({ notes: 'Scope is unclear' })
      .expect(200);
    expect(rejectRes.body.suggestion.reviewStatus).toBe('REJECTED');
    expect(mockPrisma.project.create).not.toHaveBeenCalled();

    await managerAgent
      .post(`/api/v1/suggestions/${SUGGESTION_ID}/reject`)
      .send({})
      .expect(409);
  });

  it('validates approval payloads and suggestion ids', async () => {
    const managerAgent = await loginAs('producer@houseboat.example');

    await managerAgent.get('/api/v1/suggestions/not-a-uuid').expect(400);

    await managerAgent
      .post(`/api/v1/suggestions/${SUGGESTION_ID}/approve`)
      .send({ tasks: [{ title: 'x' }] })
      .expect(400);
  });
});
