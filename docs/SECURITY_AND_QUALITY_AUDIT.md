# Security, Testing & Quality Review (Phase 14)

## 1. Security Controls Verified & Hardened

- **Authentication & RBAC:** Global `JwtAuthGuard` + `RolesGuard` (`APP_GUARD`) protect all API endpoints by default unless decorated with `@Public()`. Passwords are hashed with `bcryptjs` (`10` rounds), sessions use `httpOnly`, `SameSite=Lax` cookies (`secure: true` in production), and inactive accounts are rejected on both login and active token verification (`403`).
- **Production Environment Guards:** `loadEnvironment()` throws on startup in `production` if `JWT_ACCESS_SECRET` is `< 32` chars or if `N8N_DISPATCH_ENABLED=true` with `N8N_WEBHOOK_SECRET < 24` chars. Multi-origin `CORS_ORIGIN` values are parsed cleanly.
- **Input Validation & Error Handling:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) rejects unknown properties and invalid DTOs; `HttpExceptionFilter` returns consistent JSON error shapes without stack traces.
- **Rate Limiting:** Global `ThrottlerGuard` (`120 req/min`), plus stricter limits on `POST /auth/login` (`10/min`), `POST /automation/brief-jobs` (`20/min`), `POST /projects/:projectId/documents` (`30/min`), and `POST /automation/callbacks/brief-job` (`60/min`).
- **Private File Storage & Upload Safety:** Allowlisted MIME types + extension match + magic-byte inspection (`PDF`, `PNG`, `JPEG`, `WEBP`, `TXT`, `CSV`, `DOCX`, `XLSX`); `10 MB` size limit; non-guessable UUID storage keys; path traversal containment check in `LocalPrivateStorageService`; `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, `Content-Security-Policy: sandbox`, and CR/LF-stripped `Content-Disposition` headers.
- **AI Prompt-Injection & Untrusted Output Controls:** Client briefs are treated as untrusted text wrapped in clear delimiters; LLM outputs are validated strictly against `validateBriefExtraction` before saving; `handleCallback` rejects `extractedData > 64 KB` and strips `__proto__`, `constructor`, and `prototype` keys; AI suggestions never create projects or tasks without explicit human approval (`ADMIN`/`MANAGER`) inside a Prisma transaction.
- **Graceful Shutdown:** `app.enableShutdownHooks()` enabled in `apps/api/src/main.ts`.

## 2. Dependency Audit (`npm audit --omit=dev`)

- **Runtime production dependencies:** `0` vulnerabilities reported across `@nestjs/*`, `next`, `react`, `@prisma/client`, `bcryptjs`, `helmet`, and `lucide-react`.
- **CLI/dev tooling:** `4` high-severity notices inside `prisma` CLI's `@prisma/config` transitive dependencies (`deepmerge-ts`, `effect` — build/migration CLI only, not loaded in the NestJS API runtime).

## 3. Known Limitations (Honest Assessment)

- **Live Browser E2E:** Automated headless browser (Playwright/Chrome DevTools) visual tests were not executed in this environment because Chrome remote debugging (`DevToolsActivePort`) was unavailable on the host; UI routes were verified via TypeScript, ESLint, Node unit tests, and `next build`.
- **Single-Host Local Storage:** `LocalPrivateStorageService` stores files on local disk (`STORAGE_LOCAL_PATH`); multi-replica production hosting requires implementing `STORAGE_PROVIDER` against a private S3-compatible object store.
- **n8n & LLM Runtime:** External n8n and LLM provider endpoints are tested via deterministic mocks and local HTTP callback harnesses unless live credentials are supplied in `.env`.
