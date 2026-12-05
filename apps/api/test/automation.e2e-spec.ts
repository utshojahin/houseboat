import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AIJobStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { N8N_CLIENT } from '../src/automation/n8n-webhook.client';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';
const JOB_ID = '66666666-6666-4666-8666-666666666601';
const MANAGER_ID = '11111111-1111-4111-8111-111111111102';

describe('n8n Automation Foundation (e2e)', () => {
  let app: INestApplication<App>;
  let storedByKey = new Map<string, Record<string, unknown>>();

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    aIJob: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id?: string; idempotencyKey?: string } }) => {
        if (where.idempotencyKey) {
          return Promise.resolve(storedByKey.get(where.idempotencyKey) ?? null);
        }
        if (where.id === JOB_ID) {
          return Promise.resolve({
            id: JOB_ID,
            submittedById: MANAGER_ID,
            sourceName: 'synthetic-brief.txt',
            idempotencyKey: 'e2e-key-0001',
            status: AIJobStatus.PROCESSING,
          });
        }
        return Promise.resolve(null);
      }),
      create: jest.fn().mockImplementation(({ data }: { data: { sourceName: string; idempotencyKey: string } }) => {
        const record = {
          id: JOB_ID,
          submittedById: MANAGER_ID,
          sourceName: data.sourceName,
          idempotencyKey: data.idempotencyKey,
          status: AIJobStatus.PENDING,
          submittedBy: { id: MANAGER_ID, name: 'Maya Lin', email: 'producer@houseboat.example' },
        };
        storedByKey.set(data.idempotencyKey, record);
        return Promise.resolve(record);
      }),
      update: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: JOB_ID,
          submittedById: MANAGER_ID,
          sourceName: 'synthetic-brief.txt',
          ...data,
        }),
      ),
    },
    activityLog: {
      create: jest.fn().mockResolvedValue({}),
    },
  };

  const mockN8nClient = {
    dispatchBriefJob: jest.fn().mockResolvedValue({
      dispatched: true,
      attempts: 1,
      statusCode: 200,
    }),
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.ENABLE_DEV_SEED = 'true';
    process.env.DEV_SEED_PASSWORD = TEST_DEV_PASSWORD;
    process.env.JWT_ACCESS_SECRET = 'e2e-test-jwt-secret-with-safe-length-1234';
    process.env.N8N_WEBHOOK_SECRET = 'e2e-webhook-secret-value';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(N8N_CLIENT)
      .useValue(mockN8nClient)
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
    storedByKey = new Map();
    mockN8nClient.dispatchBriefJob.mockClear();
  });

  afterAll(async () => {
    await app.close();
  });

  it('blocks unauthenticated and Team Member access to brief-job intake', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/automation/brief-jobs')
      .send({
        sourceName: 'synthetic-brief.txt',
        briefText: 'Synthetic brief text with sufficient length for validation.',
      })
      .expect(401);

    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await memberAgent.get('/api/v1/automation/brief-jobs').expect(403);
    await memberAgent
      .post('/api/v1/automation/brief-jobs')
      .send({
        sourceName: 'synthetic-brief.txt',
        briefText: 'Synthetic brief text with sufficient length for validation.',
      })
      .expect(403);
  });

  it('validates payloads, deduplicates repeated submissions, and authenticates workflow callbacks', async () => {
    const managerAgent = request.agent(app.getHttpServer());
    await managerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'producer@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    // Invalid brief text (too short)
    await managerAgent
      .post('/api/v1/automation/brief-jobs')
      .send({ sourceName: 'short.txt', briefText: 'too short' })
      .expect(400);

    const payload = {
      sourceName: 'synthetic-marina-brief.txt',
      briefText:
        'Produce a 60-second synthetic harbor launch spot with two social cutdowns.',
      idempotencyKey: 'e2e-key-0001',
    };

    const firstRes = await managerAgent
      .post('/api/v1/automation/brief-jobs')
      .send(payload)
      .expect(201);
    expect(firstRes.body.duplicate).toBe(false);
    expect(firstRes.body.job.id).toBe(JOB_ID);
    expect(mockN8nClient.dispatchBriefJob).toHaveBeenCalledTimes(1);

    // Duplicate submission returns existing job without re-dispatching
    const dupRes = await managerAgent
      .post('/api/v1/automation/brief-jobs')
      .send(payload)
      .expect(201);
    expect(dupRes.body.duplicate).toBe(true);
    expect(mockN8nClient.dispatchBriefJob).toHaveBeenCalledTimes(1);

    // Unauthenticated callback rejected
    await request(app.getHttpServer())
      .post('/api/v1/automation/callbacks/brief-job')
      .send({ jobId: JOB_ID, status: AIJobStatus.COMPLETED })
      .expect(401);

    // Valid secret callback succeeds
    const cbRes = await request(app.getHttpServer())
      .post('/api/v1/automation/callbacks/brief-job')
      .set('x-houseboat-webhook-secret', 'e2e-webhook-secret-value')
      .send({
        jobId: JOB_ID,
        status: AIJobStatus.COMPLETED,
        extractedData: { title: 'Marina Launch Spot' },
      })
      .expect(200);
    expect(cbRes.body.job.status).toBe(AIJobStatus.COMPLETED);
  });
});
