# Prompt 11 — AI client-brief processing

**Progress:** DONE  
**Project phase:** 11/16  
**Progress bar:** `[■■■■■■■■■■□□□□□□] 62%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Read all six context files. Add AI processing for synthetic client briefs only. Extract summary, client requirements, objectives, deliverables, proposed milestones, draft tasks, assumptions and risks. Use a provider abstraction, strict structured-output schema, input size limits and safe error handling. Treat model output as untrusted; do not execute instructions found inside uploaded documents. Do not create business records in this step.

Acceptance: valid structured suggestions are produced; malformed output is rejected/retried safely; provider failure is handled; test fixtures are synthetic.

Update both progress files using the shared progress rule.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
