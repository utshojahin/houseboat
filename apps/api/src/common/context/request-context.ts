import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  requestId: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/**
 * Runs the supplied callback (and everything it awaits) inside the current
 * request's async context so any downstream service can read the correlation id
 * without threading it through every function signature.
 */
export function runWithRequestContext<T>(context: RequestContext, callback: () => T): T {
  return storage.run(context, callback);
}

export function getRequestContext(): RequestContext | undefined {
  return storage.getStore();
}

export function getRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

/**
 * Suffix appended to log lines so every boundary log can be correlated back to
 * the originating HTTP request. Empty when called outside a request.
 */
export function correlationSuffix(): string {
  const requestId = getRequestId();
  return requestId ? ` [req:${requestId}]` : '';
}
