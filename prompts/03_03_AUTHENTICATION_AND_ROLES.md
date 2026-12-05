# Prompt 03 — Authentication and role-based access

**Progress:** TODO  
**Project phase:** 3/16  
**Progress bar:** `[■■□□□□□□□□□□□□□□] 12%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Read all six context files. Implement secure sign-in and backend authentication using the existing architecture. Add Admin, Manager/Producer and Team Member roles as proposed roles, but make role labels/configuration easy to adjust after supervisor confirmation. Enforce permissions in NestJS guards/services, not only in the UI. Hash passwords, validate DTOs, protect routes and provide clear auth errors. Use seeded demo accounts only in local development and document them without real credentials.

Acceptance: login/logout works; protected routes are protected; role permissions are tested; no secrets or plaintext passwords; frontend auth states are polished.

Update both progress files using the shared progress rule.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
