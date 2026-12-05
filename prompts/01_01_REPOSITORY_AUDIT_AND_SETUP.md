# Prompt 01 — Repository audit and setup

**Progress:** DONE  
**Project phase:** 1/16  
**Progress bar:** `[□□□□□□□□□□□□□□□□] 0%` (phase position; overall completion is tracked in `/PROGRESS.md`)

## Instructions

Inspect the repository and read all six `context/` files. Do not build product features yet. Identify the current framework, package manager, existing code and gaps. Propose the smallest clean monorepo structure from context/03. Set up only missing foundations, scripts, linting/formatting and `.env.example` placeholders. Do not overwrite working code or add unnecessary dependencies.

Acceptance: repository structure is documented; app/API start commands are known; lint/typecheck scripts exist where applicable; no secrets are committed.

At the end update `PROGRESS.md` and `prompts/00_PROMPT_INDEX.md`: mark this prompt DONE only if acceptance passes; record changed files, commands/tests, blockers, next prompt and overall progress bar.

## Output format
Keep the response concise:
1. Result: DONE / BLOCKED.
2. Changed files.
3. Commands and tests run (with outcomes).
4. Known issues or decisions needed.
5. Exact next prompt.

Do not repeat the context files. Do not claim completion without evidence.
