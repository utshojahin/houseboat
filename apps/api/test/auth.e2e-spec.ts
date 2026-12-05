import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';

describe('Authentication & RBAC (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.ENABLE_DEV_SEED = 'true';
    process.env.DEV_SEED_PASSWORD = TEST_DEV_PASSWORD;
    process.env.JWT_ACCESS_SECRET = 'e2e-test-jwt-secret-with-safe-length-1234';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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

  it('allows public health check and blocks unauthenticated /auth/me', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('rejects malformed login DTOs and unknown fields', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: 'short' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@houseboat.example',
        password: TEST_DEV_PASSWORD,
        unexpectedField: true,
      })
      .expect(400);
  });

  it('rejects wrong password and inactive accounts', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@houseboat.example',
        password: 'IncorrectPassword!99',
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'inactive@houseboat.example',
        password: TEST_DEV_PASSWORD,
      })
      .expect(403);
  });

  it('supports login, /auth/me, and logout cookie lifecycle', async () => {
    const agent = request.agent(app.getHttpServer());

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@houseboat.example',
        password: TEST_DEV_PASSWORD,
      })
      .expect(200);

    expect(loginRes.body.user.email).toBe('admin@houseboat.example');
    expect(loginRes.body.user.passwordHash).toBeUndefined();
    const setCookieHeader = loginRes.headers['set-cookie'];
    expect(Array.isArray(setCookieHeader) ? setCookieHeader.join(';') : '').toContain(
      'HttpOnly',
    );

    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    expect(meRes.body.user.role).toBe('ADMIN');

    await agent.post('/api/v1/auth/logout').expect(200);
    await agent.get('/api/v1/auth/me').expect(401);
  });

  it('enforces Admin, Manager/Producer, and Team Member permissions in backend guards', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: 'admin@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await adminAgent.get('/api/v1/auth/permissions/admin').expect(200);
    await adminAgent.get('/api/v1/auth/permissions/manager').expect(200);
    await adminAgent.get('/api/v1/auth/permissions/member').expect(200);

    const managerAgent = request.agent(app.getHttpServer());
    await managerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'producer@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await managerAgent.get('/api/v1/auth/permissions/admin').expect(403);
    await managerAgent.get('/api/v1/auth/permissions/manager').expect(200);
    await managerAgent.get('/api/v1/auth/permissions/member').expect(200);

    const memberAgent = request.agent(app.getHttpServer());
    await memberAgent
      .post('/api/v1/auth/login')
      .send({ email: 'member@houseboat.example', password: TEST_DEV_PASSWORD })
      .expect(200);

    await memberAgent.get('/api/v1/auth/permissions/admin').expect(403);
    await memberAgent.get('/api/v1/auth/permissions/manager').expect(403);
    await memberAgent.get('/api/v1/auth/permissions/member').expect(200);
  });
});
