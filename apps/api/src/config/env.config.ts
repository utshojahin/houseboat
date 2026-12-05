import { Logger } from '@nestjs/common';

export interface AppEnvironment {
  nodeEnv: 'development' | 'test' | 'production';
  apiPort: number;
  apiPrefix: string;
  corsOrigin: string;
  jwtAccessSecret: string;
  jwtAccessExpiresInSeconds: number;
  enableDevSeed: boolean;
  devSeedPassword: string;
  storageLocalPath: string;
  maxUploadSizeBytes: number;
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

  return {
    nodeEnv,
    apiPort,
    apiPrefix,
    corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000').trim(),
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
  };
}
