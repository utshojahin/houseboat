import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { runWithRequestContext } from '../context/request-context';

export const REQUEST_ID_HEADER = 'x-request-id';
const MAX_REQUEST_ID_LENGTH = 128;

/**
 * Establishes a correlation id for every request. An inbound `x-request-id`
 * header is honoured (so an upstream caller or n8n can stitch together a whole
 * flow); otherwise a UUID is generated. The id is echoed on the response and
 * made available to all downstream services via the request context.
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const candidate = Array.isArray(incoming) ? incoming[0] : incoming;
  const requestId =
    typeof candidate === 'string' && candidate.trim().length > 0
      ? candidate.trim().slice(0, MAX_REQUEST_ID_LENGTH)
      : randomUUID();

  res.setHeader(REQUEST_ID_HEADER, requestId);
  runWithRequestContext({ requestId }, () => next());
}
