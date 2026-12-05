# n8n Automation Foundation (Phase 10)

## 1. Architecture & Flow

```text
Authenticated Manager/Admin
  └─▶ POST /api/v1/automation/brief-jobs
        ├─ Creates traceable AIJob (UUID, idempotencyKey, PENDING)
        └─ Dispatches to N8N_WEBHOOK_BASE_URL + N8N_BRIEF_WEBHOOK_PATH (when N8N_DISPATCH_ENABLED=true)
              └─▶ n8n Webhook: houseboat-brief-intake
                    ├─ Validates secret & required fields
                    ├─ Responds 202 Accepted (traceable jobId)
                    └─ Calls POST /api/v1/automation/callbacks/brief-job (with retries)
```

## 2. Callback Authentication

- `POST /api/v1/automation/callbacks/brief-job` is marked `@Public()` so n8n can reach it without a user JWT session, and is authenticated via the `x-houseboat-webhook-secret` header.
- `AutomationService` verifies `x-houseboat-webhook-secret` against `N8N_WEBHOOK_SECRET` using constant-time `crypto.timingSafeEqual`. Missing or mismatched secrets return `401 Unauthorized`.

## 3. Idempotency & Retry Strategy

- **Submission idempotency:** `SubmitBriefJobDto` accepts an optional `idempotencyKey` (or derives a deterministic SHA-256 key from `actorId + sourceName + briefText`). Duplicate submissions return `{ job, duplicate: true }` without creating duplicate `AIJob` rows or re-dispatching to n8n.
- **Outbound dispatch retries:** `HttpN8nWebhookClient` retries transient network or `5xx` errors up to 3 attempts with exponential backoff (`250ms`, `500ms`), and aborts immediately on `4xx` validation/auth errors. Failures transition the `AIJob` to `FAILED` with a safe `errorMessage`.
- **n8n callback retries:** The exported `Callback HouseBoat API` node (`automation/n8n/houseboat-brief-intake.workflow.json`) is configured with `retryOnFail: true`, `maxTries: 3`, and `waitBetweenTries: 2000`.

## 4. Local Testing & Version-Controlled Workflow

- **Workflow export:** `automation/n8n/houseboat-brief-intake.workflow.json` (uses `{{$env.HOUSEBOAT_API_BASE_URL}}` and `{{$env.N8N_WEBHOOK_SECRET}}`; no secrets committed).
- **Local smoke script:** `node automation/n8n/test-webhook.mjs` (tests brief-job intake, duplicate submission deduplication, and authenticated callback with synthetic data).
