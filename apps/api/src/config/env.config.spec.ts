import { loadEnvironment } from './env.config';

describe('loadEnvironment', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('throws in production when JWT_ACCESS_SECRET is missing or too short', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_ACCESS_SECRET;
    expect(() => loadEnvironment()).toThrow(/JWT_ACCESS_SECRET/);

    process.env.JWT_ACCESS_SECRET = 'too-short';
    expect(() => loadEnvironment()).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('throws in production when n8n is enabled without a strong webhook secret', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_ACCESS_SECRET = 'a-very-secure-production-jwt-secret-key-32+';
    process.env.N8N_DISPATCH_ENABLED = 'true';
    process.env.N8N_WEBHOOK_SECRET = 'short';

    expect(() => loadEnvironment()).toThrow(/N8N_WEBHOOK_SECRET/);
  });

  it('parses comma-separated CORS origins cleanly', () => {
    process.env.NODE_ENV = 'development';
    process.env.CORS_ORIGIN = 'http://localhost:3000, https://staging.houseboat.example';

    const env = loadEnvironment();
    expect(env.corsOrigin).toEqual([
      'http://localhost:3000',
      'https://staging.houseboat.example',
    ]);
  });
});
