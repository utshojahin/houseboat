import type { AuthenticatedUser, RoleDefinition } from './roles';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errorName: string;

  constructor(statusCode: number, message: string, errorName = 'ApiError') {
    super(message);
    this.statusCode = statusCode;
    this.errorName = errorName;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let errorName = 'ApiError';

    try {
      const payload = (await response.json()) as {
        message?: string | string[];
        error?: string;
      };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(' ');
      } else if (typeof payload.message === 'string') {
        message = payload.message;
      }
      if (typeof payload.error === 'string') {
        errorName = payload.error;
      }
    } catch {
      // Fall back to HTTP status message if response body is not JSON.
    }

    throw new ApiError(response.status, message, errorName);
  }

  return (await response.json()) as T;
}

export async function loginApi(
  email: string,
  password: string,
): Promise<{ user: AuthenticatedUser; roles: RoleDefinition[] }> {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function logoutApi(): Promise<{ ok: boolean }> {
  return apiRequest('/auth/logout', {
    method: 'POST',
  });
}

export async function getMeApi(): Promise<{ user: AuthenticatedUser }> {
  return apiRequest('/auth/me', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getRolesApi(): Promise<{ roles: RoleDefinition[] }> {
  return apiRequest('/auth/roles', {
    method: 'GET',
    cache: 'no-store',
  });
}
