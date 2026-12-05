# 06 — Engineering Rules

## Working method
- Read all six context files before each task.
- Work only on the prompt currently supplied. Do not jump ahead.
- Inspect the existing repository before changing it.
- Preserve working code and existing conventions.
- Implement in small, reviewable steps.
- Ask only when a decision blocks safe implementation; otherwise state a reasonable assumption.
- Do not rewrite the whole project to fix a small issue.

## Code quality
- TypeScript strict mode where practical.
- Clear module boundaries and descriptive names.
- Keep business logic out of UI components.
- Validate all inputs on the server.
- Use DTOs and centralized error handling in NestJS.
- Avoid `any`; explain unavoidable exceptions.
- No duplicated business rules across frontend and backend.
- Add tests for important permissions, validation and workflows.

## Security
- Hash passwords using a suitable password-hashing library.
- Enforce authorization on every protected API route.
- Rate-limit authentication and AI endpoints.
- Validate file type, size and access.
- Protect against injection, XSS, CSRF where applicable, IDOR and unsafe uploads.
- Keep secrets in environment variables.
- Never log passwords, tokens, credentials or confidential document contents.
- Use synthetic data until company approval.

## Definition of done
A task is DONE only when:
1. The feature works end-to-end.
2. Relevant tests pass.
3. Validation and authorization are present.
4. Loading, empty, error and success states exist where relevant.
5. No obvious console/build errors remain.
6. Documentation and `PROGRESS.md` are updated.
7. Screenshots use safe synthetic data.

## Token efficiency
Return concise implementation notes. Avoid repeating context. Inspect targeted files, make focused edits, and summarize only changed files, commands/tests, blockers and next step.
