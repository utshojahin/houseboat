# Prompt 04 — Database schema and migrations

**Progress:** TODO  
**Project phase:** 4/16  
**Progress bar:** `[■■■□□□□□□□□□□□□□] 19%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Read all six context files. Design and implement the initial Prisma/PostgreSQL schema for users, projects, tasks, milestones, documents metadata, activity logs, AI jobs and AI suggestions. Refine fields only where necessary and document assumptions. Add relations, foreign keys, indexes, timestamps and archive behavior. Generate and run migrations against a local development database. Add synthetic seed data only.

Acceptance: migrations run cleanly; Prisma client generates; relationships and indexes are documented; seed data works; no real company records.

Update both progress files using the shared progress rule.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
