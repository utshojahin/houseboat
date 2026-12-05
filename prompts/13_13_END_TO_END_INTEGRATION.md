# Prompt 13 — End-to-end integration

**Progress:** TODO  
**Project phase:** 13/16  
**Progress bar:** `[■■■■■■■■■■■■□□□□] 75%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Read all six context files. Connect the complete flow: synthetic brief submitted → n8n job → AI extraction → validated suggestion → manager review → approval → project/tasks created → dashboard updated. Add correlation IDs and useful logs without logging private document contents. Verify failures at each boundary and provide retry/recovery guidance.

Acceptance: one complete happy path and key failure paths pass end-to-end; duplicate requests do not duplicate projects; all records are traceable.

Update both progress files using the shared progress rule.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
