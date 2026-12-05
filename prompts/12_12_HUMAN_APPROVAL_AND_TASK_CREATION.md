# Prompt 12 — Human approval and task creation

**Progress:** TODO  
**Project phase:** 12/16  
**Progress bar:** `[■■■■■■■■■■■□□□□□] 69%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Read all six context files. Build a manager review screen for AI suggestions. Show source, extracted details, proposed tasks and warnings. Allow editing, rejecting or approving. Only explicit authorized approval may create a project and tasks through NestJS business services. Record reviewer, timestamps and audit events. Prevent duplicate approval/submission.

Acceptance: AI suggestions cannot create records without approval; approval permissions are enforced; audit trail and idempotency tests pass; UI is clear and polished.

Update both progress files using the shared progress rule.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
