# Prompt 08 — Project documents and digital assets

**Progress:** TODO  
**Project phase:** 8/16  
**Progress bar:** `[■■■■■■■□□□□□□□□□] 44%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Read all six context files. Implement private project/task file attachments using approved local development storage or an explicitly configured private object store. Store metadata in PostgreSQL. Validate size, MIME type and extension; enforce authorization on upload/download; use non-guessable storage keys. Do not expose public file URLs. Add document list, preview/download where safe, and clear upload errors.

Acceptance: authorized upload/list/download works; unauthorized access is denied; file validation tests pass; no confidential files or public links.

Update both progress files using the shared progress rule.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
