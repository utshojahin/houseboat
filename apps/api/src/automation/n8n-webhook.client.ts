import { Injectable, Logger } from '@nestjs/common';
import { loadEnvironment } from '../config/env.config';

export interface WebhookDispatchPayload {
  jobId: string;
  idempotencyKey: string;
  sourceName: string;
  briefText: string;
  submittedById: string;
}

export interface WebhookDispatchResult {
  dispatched: boolean;
  attempts: number;
  statusCode?: number;
  errorMessage?: string;
}

export const N8N_CLIENT = Symbol('N8N_CLIENT');

export interface N8nWebhookClient {
  dispatchBriefJob(payload: WebhookDispatchPayload): Promise<WebhookDispatchResult>;
}

@Injectable()
export class HttpN8nWebhookClient implements N8nWebhookClient {
  private readonly logger = new Logger(HttpN8nWebhookClient.name);

  async dispatchBriefJob(
    payload: WebhookDispatchPayload,
  ): Promise<WebhookDispatchResult> {
    const env = loadEnvironment();

    if (!env.n8nDispatchEnabled) {
      return {
        dispatched: false,
        attempts: 0,
      };
    }

    const url = `${env.n8nWebhookBaseUrl}${env.n8nBriefWebhookPath}`;
    const maxAttempts = 3;
    let lastError = 'Unknown webhook error';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-houseboat-webhook-secret': env.n8nWebhookSecret,
            'x-idempotency-key': payload.idempotencyKey,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          return {
            dispatched: true,
            attempts: attempt,
            statusCode: response.status,
          };
        }

        lastError = `n8n webhook returned HTTP ${response.status}`;
        if (response.status >= 400 && response.status < 500) {
          // Do not retry 4xx client/validation rejections.
          return {
            dispatched: false,
            attempts: attempt,
            statusCode: response.status,
            errorMessage: lastError,
          };
        }
      } catch (error) {
        lastError =
          error instanceof Error ? error.message : 'Network error dispatching webhook';
      }

      if (attempt < maxAttempts) {
        const backoffMs = 250 * 2 ** (attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }

    this.logger.warn(
      `Failed to dispatch job ${payload.jobId} to n8n after ${maxAttempts} attempts: ${lastError}`,
    );

    return {
      dispatched: false,
      attempts: maxAttempts,
      errorMessage: lastError,
    };
  }
}
