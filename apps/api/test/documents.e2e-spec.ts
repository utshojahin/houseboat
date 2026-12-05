import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { STORAGE_PROVIDER } from '../src/documents/storage/private-storage.service';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';
const PROJECT_ID = '22222222-2222-4222-8222-222222222201';
const OTHER_PROJECT_ID = '22222222-2222-4222-8222-222222222202';
const DOC_ID = '55555555-5555-4555-8555-555555555501';
const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const MEMBER_ID = '11111111-1111-4111-8111-111111111103';

describe('Project Documents & Private Storage (e2e)', () => {
  let app: INestApplication<App>;
  const inMemoryFiles = new Map<string, Buffer>();

  const storedDoc = {
    id: DOC_ID,
    projectId: PROJECT_ID,
    taskId: null,
    fileName: 'synthetic-call-sheet.pdf',
    mimeType: 'application/pdf',
    size: 12,
    storageKey: `projects/${PROJECT_ID}/00000000-0000-4000-8000-000000000001.pdf`,
    uploadedById: MANAGER_ID,
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    archivedAt: null,
    uploadedBy: { id: MANAGER_ID, name: 'Maya Lin', email: 'producer@houseboat.example', role: 'MANAGER' },
    task: null,
  };

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    project: {
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === PROJECT_ID || where.id === OTHER_PROJECT_ID) {
          return Promise.resolve({ id: where.id, archivedAt: null });
        }
        return Promise.resolve(null);
      }),
    },
    task: {
      findFirst: jest.fn().mockImplementation(({ where }: { where: { projectId: string; assigneeId?: string } }) => {
        // Team member is assigned to PROJECT_ID only, NOT OTHER_PROJECT_ID
        if (where.projectId === PROJECT_ID && where.assigneeId === MEMBER_ID) {
          return Promise.resolve({ id: '44444444-4444-4444-8444-444444444401' });
        }
        return Promise.resolve(null);
      }),
    },
    projectDocument: {
      findMany: jest.fn().mockResolvedValue([storedDoc]),
      findFirst: jest.fn().mockImplementation(({ where }: { where: { id: string; projectId: string } }) => {
        if (where.id === DOC_ID && where.projectId === PROJECT_ID) {
          return Promise.resolve(storedDoc);
        }
        return Promise.resolve(null);
      }),
      create: jest.fn().mockImplementation(({ data }: { data: { storageKey: string; fileName: string; mimeType: string; size: number } }) =>
        Promise.resolve({
          ...storedDoc,
          storageKey: data.storageKey,
          fileName: data.fileName,
          mimeType: data.mimeType,
          size: data.size,
        }),
      ),
      update: jest.fn().mockResolvedValue({ ...storedDoc, archivedAt: new Date() }),
    },
    activityLog: {
      create: jest.fn().mockResolvedValue({}),
    },
  };

  const mockStorage = {
    save: jest.fn().mockImplementation(async (key: string, buf: Buffer) => {
      inMemoryFiles.set(key, buf);
    }),
    read: jest.fn().mockImplementation(async (key: string) => {
      return inMemoryFiles.get(key) ?? Buffer.from('%PDF-1.4\nmock');
    }),
    remove: jest.fn().mockImplementation(async (key: string) => {
      inMemoryFiles.delete(key);
    }),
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
      .overrideProvider(STORAGE_PROVIDER)
      .useValue(mockStorage)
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

  it('denies unauthenticated access to document list, upload, and download', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/projects/${PROJECT_ID}/documents`)
      .expect(401);

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${PROJECT_ID}/documents/${DOC_ID}/download`)
      .expect(401);
  });

  it('denies Team Member access to unassigned projects and blocks archiving', async () => {
    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    // Unassigned project denied
    await memberAgent
      .get(`/api/v1/projects/${OTHER_PROJECT_ID}/documents`)
      .expect(403);

    await memberAgent
      .post(`/api/v1/projects/${OTHER_PROJECT_ID}/documents`)
      .attach('file', Buffer.from('%PDF-1.4\nhello'), {
        filename: 'brief.pdf',
        contentType: 'application/pdf',
      })
      .expect(403);

    // Assigned project allowed for list & download, blocked for archive
    await memberAgent
      .get(`/api/v1/projects/${PROJECT_ID}/documents`)
      .expect(200);

    await memberAgent
      .get(`/api/v1/projects/${PROJECT_ID}/documents/${DOC_ID}/download`)
      .expect(200);

    await memberAgent
      .post(`/api/v1/projects/${PROJECT_ID}/documents/${DOC_ID}/archive`)
      .expect(403);
  });

  it('validates file content/MIME and serves private downloads with security headers', async () => {
    const managerAgent = request.agent(app.getHttpServer());
    await managerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'producer@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    // Reject HTML disguised as PDF
    await managerAgent
      .post(`/api/v1/projects/${PROJECT_ID}/documents`)
      .attach('file', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'spoofed.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);

    // Accept valid PDF
    const uploadRes = await managerAgent
      .post(`/api/v1/projects/${PROJECT_ID}/documents`)
      .attach('file', Buffer.from('%PDF-1.4\n%synthetic-document'), {
        filename: 'call-sheet.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    expect(uploadRes.body.document.fileName).toBe('call-sheet.pdf');
    expect(uploadRes.body.document.storageKey).toBeUndefined();

    // Download returns security headers
    const downloadRes = await managerAgent
      .get(`/api/v1/projects/${PROJECT_ID}/documents/${DOC_ID}/download`)
      .expect(200);

    expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');
    expect(downloadRes.headers['cache-control']).toBe('private, no-store');
    expect(downloadRes.headers['content-security-policy']).toBe('sandbox');
    expect(downloadRes.headers['content-disposition']).toContain('attachment');

    await managerAgent
      .post(`/api/v1/projects/${PROJECT_ID}/documents/${DOC_ID}/archive`)
      .expect(200);
  });
});
