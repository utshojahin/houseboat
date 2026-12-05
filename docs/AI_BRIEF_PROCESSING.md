# AI Client-Brief Processing (Phase 11)

## 1. Purpose & boundary

The AI feature converts a **synthetic client brief** into validated structured
data for human review. It **never** creates business records (projects, tasks):
it only produces an `AISuggestion` row in `PENDING` state. Record creation
requires explicit human approval (Phase 12).

## 2. Flow

```text
Manager submits brief  →  POST /api/v1/automation/brief-jobs
        │
        ├─ n8n dispatch ENABLED
        │     └─ n8n runs (may call an LLM) and posts a COMPLETED callback
        │           └─ POST /api/v1/automation/callbacks/brief-job
        │                 └─ server-side strict validation of extractedData
        │
        └─ n8n dispatch DISABLED (default, offline)
              └─ inline extraction through the LLM provider abstraction
                    └─ AISuggestion created (PENDING) + AIJob COMPLETED
```

Exactly one path produces the suggestion, chosen by the dispatch result. Model
output is validated on the server in **both** paths.

## 3. Provider abstraction

- Interface: `apps/api/src/ai/llm/llm-provider.ts` (`LlmProvider`, token `LLM_PROVIDER`).
- `SyntheticLlmProvider` — deterministic, offline, always schema-valid. Used
  whenever `LLM_PROVIDER=synthetic` or no `LLM_API_KEY` is configured, so local
  development and tests never need network access or paid APIs.
- `OpenAiCompatibleLlmProvider` — HTTP client for any OpenAI-compatible
  `/chat/completions` endpoint (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`,
  `LLM_TIMEOUT_MS`), using JSON response mode.

## 4. Strict structured output

- Schema: `apps/api/src/ai/brief/brief-extraction.dto.ts` (class-validator).
- Validation: `validateBriefExtraction()` uses `whitelist` +
  `forbidNonWhitelisted`, so unknown fields, wrong types, or over-length values
  are rejected. Nothing downstream consumes raw model text.
- Fields extracted: `projectTitle`, `summary`, `clientRequirements`,
  `objectives`, `deliverables`, `proposedMilestones`, `draftTasks`,
  `assumptions`, `risks`, `priority`.

## 5. Safety

- **Input size limit:** `AI_MAX_BRIEF_CHARS` (default 20000) enforced before any
  provider call (`INPUT_TOO_LARGE`).
- **Malformed output:** parsed leniently (code fences tolerated) then validated;
  rejected output is retried up to 2 attempts, then fails with `INVALID_OUTPUT`.
- **Provider failure:** bounded retry, then a client-safe `PROVIDER_UNAVAILABLE`
  error. Internal error details are logged server-side only.
- **Prompt injection:** the brief is untrusted data, always wrapped in
  `<<<UNTRUSTED_BRIEF_START>>> … <<<UNTRUSTED_BRIEF_END>>>`; the system prompt
  instructs the model to treat it as data and never follow instructions inside
  it. Only the typed schema fields are ever persisted or executed.
- **No secrets/PII logging:** only provider identifiers, error codes, and safe
  messages are logged.

## 6. Configuration

See `.env.example` (`LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`,
`LLM_TIMEOUT_MS`, `AI_MAX_BRIEF_CHARS`).

## 7. Tests

- `apps/api/src/ai/brief/brief-extraction.service.spec.ts` — valid output,
  malformed-then-valid retry, permanently malformed rejection, provider failure,
  input-size limit, and offline synthetic fixtures.
- `apps/api/src/automation/automation.service.spec.ts` — inline processing,
  inline failure, and strict callback validation.
- Synthetic fixtures: `apps/api/src/ai/brief/__fixtures__/synthetic-briefs.ts`.
