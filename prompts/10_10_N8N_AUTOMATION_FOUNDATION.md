# Prompt 10 — n8n automation foundation

**Progress:** TODO  
**Project phase:** 10/16  
**Progress bar:** `[■■■■■■■■■□□□□□□□] 56%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Read all six context files. Set up the n8n integration foundation without connecting real company accounts. Create a documented development workflow/webhook that accepts a synthetic brief payload, validates required fields, handles errors and returns a traceable job identifier. Keep secrets in environment variables. Add retry/idempotency strategy and document how the API authenticates workflow callbacks.

Acceptance: local test webhook works with synthetic data; workflow export is version-controlled; secrets are absent; errors and duplicate submissions are handled.

Update both progress files using the shared progress rule.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
