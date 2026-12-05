import { Logger } from '@nestjs/common';

export interface AppEnvironment {
  nodeEnv: 'development' | 'test' | 'production';
  apiPort: number;
  apiPrefix: string;
  corsOrigin: string | string[];
  jwtAccessSecret: string;
  jwtAccessExpiresInSeconds: number;
  enableDevSeed: boolean;
  devSeedPassword: string;
  storageLocalPath: string;
  maxUploadSizeBytes: number;
  n8nDispatchEnabled: boolean;
  n8nWebhookBaseUrl: string;
  n8nBriefWebhookPath: string;
  n8nWebhookSecret: string;
  llmProvider: string;
  llmApiKey: string;
  llmBaseUrl: string;
  llmModel: string;
  llmTimeoutMs: number;
  aiMaxBriefChars: number;
}

const logger = new Logger('EnvConfig');

function parseDurationToSeconds(raw: string | undefined, fallbackSeconds: number): number {
  if (!raw) return fallbackSeconds;
  const trimmed = raw.trim();
  const match = /^(\d+)([smhd]?)$/i.exec(trimmed);
  if (!match) return fallbackSeconds;
  const value = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };
  return value * (multipliers[unit] ?? 1);
}

export function loadEnvironment(): AppEnvironment {
  const rawNodeEnv = process.env.NODE_ENV ?? 'development';
  const nodeEnv: AppEnvironment['nodeEnv'] =
    rawNodeEnv === 'production' || rawNodeEnv === 'test' ? rawNodeEnv : 'development';

  const jwtSecret = process.env.JWT_ACCESS_SECRET?.trim();
  if (nodeEnv === 'production' && (!jwtSecret || jwtSecret.length < 32)) {
    throw new Error(
      'JWT_ACCESS_SECRET must be configured with at least 32 characters in production.',
    );
  }

  const n8nSecret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (
    nodeEnv === 'production' &&
    process.env.N8N_DISPATCH_ENABLED === 'true' &&
    (!n8nSecret || n8nSecret.length < 24)
  ) {
    throw new Error(
      'N8N_WEBHOOK_SECRET must be configured with at least 24 characters in production when n8n is enabled.',
    );
  }

  if (nodeEnv !== 'production' && !jwtSecret) {
    logger.warn(
      'JWT_ACCESS_SECRET is not set; using an ephemeral local development secret.',
    );
  }

  const parsedPort = Number(process.env.API_PORT ?? '4000');
  const apiPort = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 4000;

  const rawPrefix = (process.env.API_PREFIX ?? '/api/v1').trim();
  const apiPrefix = rawPrefix.startsWith('/') ? rawPrefix.slice(1) : rawPrefix;

  const enableDevSeed =
    nodeEnv !== 'production' && process.env.ENABLE_DEV_SEED !== 'false';

  const rawCors = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const corsOrigin = rawCors.length <= 1 ? (rawCors[0] ?? 'http://localhost:3000') : rawCors;

  return {
    nodeEnv,
    apiPort,
    apiPrefix,
    corsOrigin,
    jwtAccessSecret:
      jwtSecret && jwtSecret.length > 0
        ? jwtSecret
        : 'houseboat-local-dev-only-jwt-secret-change-me',
    jwtAccessExpiresInSeconds: parseDurationToSeconds(
      process.env.JWT_ACCESS_EXPIRES_IN,
      900,
    ),
    enableDevSeed,
    devSeedPassword:
      process.env.DEV_SEED_PASSWORD?.trim() || 'HouseBoatDev!2026',
    storageLocalPath:
      process.env.STORAGE_LOCAL_PATH?.trim() || './storage/uploads',
    maxUploadSizeBytes:
      Math.max(1, Number(process.env.MAX_UPLOAD_SIZE_MB ?? '10') || 10) *
      1024 *
      1024,
    n8nDispatchEnabled: process.env.N8N_DISPATCH_ENABLED === 'true',
    n8nWebhookBaseUrl: (
      process.env.N8N_WEBHOOK_BASE_URL?.trim() || 'http://localhost:5678'
    ).replace(/\/$/, ''),
    n8nBriefWebhookPath:
      process.env.N8N_BRIEF_WEBHOOK_PATH?.trim() ||
      '/webhook/houseboat-brief-intake',
    n8nWebhookSecret:
      n8nSecret && n8nSecret.length > 0
        ? n8nSecret
        : 'houseboat-local-dev-webhook-secret',
    llmProvider: (process.env.LLM_PROVIDER ?? 'synthetic').trim().toLowerCase(),
    llmApiKey: process.env.LLM_API_KEY?.trim() || '',
    llmBaseUrl: (
      process.env.LLM_BASE_URL?.trim() || 'https://api.openai.com/v1'
    ).replace(/\/$/, ''),
    llmModel: process.env.LLM_MODEL?.trim() || 'gpt-4o-mini',
    llmTimeoutMs: Math.max(
      1000,
      Number(process.env.LLM_TIMEOUT_MS ?? '30000') || 30000,
    ),
    aiMaxBriefChars: Math.max(
      1000,
      Number(process.env.AI_MAX_BRIEF_CHARS ?? '20000') || 20000,
    ),
  };
}
