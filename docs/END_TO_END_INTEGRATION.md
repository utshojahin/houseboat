# End-to-End Integration (Phase 13)

## 1. Complete flow

```text
Manager submits synthetic brief
  └─▶ POST /api/v1/automation/brief-jobs          (JWT: MANAGER/ADMIN)
        ├─ AIJob created (PENDING, idempotencyKey, correlationId)
        ├─ n8n dispatch ENABLED  ─▶ n8n webhook ─▶ POST /callbacks/brief-job (COMPLETED + extractedData)
        │                                             └─ strict schema validation → AISuggestion (PENDING)
        └─ n8n dispatch DISABLED ─▶ inline LLM extraction (retry ≤2) → AISuggestion (PENDING)
              └─▶ GET  /api/v1/suggestions?status=PENDING        (manager review)
                    └─▶ POST /api/v1/suggestions/:id/approve      (explicit human approval)
                          └─ Project + Milestones + Tasks created; suggestion APPROVED
                                └─▶ GET /api/v1/dashboard          (metrics recomputed from live data)
```

Exactly one path produces the `AISuggestion`; the choice is driven by the n8n
dispatch result. Business records (projects/tasks) are only created by the
approval endpoint — never by the AI workflow.

## 2. Traceability (correlation IDs)

- **Request id:** `requestIdMiddleware` (applied globally in `apps/api/src/app.module.ts`)
  honours an inbound `x-request-id` header or generates a UUID, echoes it on the
  response, and stores it in an `AsyncLocalStorage` request context
  (`apps/api/src/common/context/request-context.ts`). n8n and clients can pass
  the same id to stitch a whole flow together.
- **Persisted id:** each `AIJob` stores the originating `correlationId`
  (column + index, migration `20261205142921_add_ai_job_correlation_id`).
- **Audit trail:** every `ActivityLog` written by the automation/suggestion
  services is enriched with `metadata.correlationId`.
- **Logs:** every boundary log line is suffixed with `[req:<id>]`. Only
  identifiers, statuses and error codes are logged — **never brief text,
  document contents, tokens or secrets**.

## 3. Boundary failures and recovery

| Boundary | Failure | Handling | Recovery |
|---|---|---|---|
| Submission | Duplicate `idempotencyKey` (explicit or derived SHA-256) | Returns existing job with `duplicate: true`; no new `AIJob`/dispatch | Idempotent by design — retry the POST safely |
| Submission → n8n | Network error / `5xx` | 3 attempts, exponential backoff (250/500ms), no 4xx retry | Job → `FAILED` + safe `errorMessage`; resubmit with a new key to retry |
| Submission → n8n | `4xx` (auth/validation) | Immediate abort (no retry) | Fix webhook config/secret, then resubmit |
| Local extraction | Malformed model output | Retried ≤2 attempts, then `INVALID_OUTPUT` | Job → `FAILED` (safe message); resubmit |
| Local extraction | Provider unavailable | Bounded retry, then `PROVIDER_UNAVAILABLE` | Job → `FAILED`; resubmit after provider recovers |
| Workflow callback | Missing/wrong `x-houseboat-webhook-secret` | `401`, no state change | Correct the secret, replay the callback |
| Workflow callback | Malformed `extractedData` | Logged + discarded, no suggestion created | n8n may retry; output must satisfy the schema |
| Workflow callback | Duplicate callback for a job | Detected via existing suggestion; no second suggestion | Safe replay (idempotent) |
| Approval | Repeated / concurrent approval | Atomic `updateMany({ reviewStatus: PENDING })` claim → `409` | Never creates a second project; existing records remain |
| Approval | Failure mid-creation | Best-effort rollback (delete created project, release claim to `PENDING`) | Safe to retry the approval |

## 4. Tests

`apps/api/test/integration.e2e-spec.ts` drives the whole pipeline over HTTP with
a stateful in-memory Prisma stand-in and covers: the full happy path
(submit → extraction → review → approval → project/milestones/tasks → dashboard),
duplicate submission de-duplication, duplicate-approval rejection, callback
secret/validation/idempotency boundaries, malformed-callback rejection,
authorization (401/403) and approval-input validation.
