# HouseBoat Internship Report Evidence Pack (AIUB CSC 4299)

> **Purpose:** Factual, verification-backed evidence compiled from the implemented repository (`16/16` staged build phases). **No fabricated company metrics, no unverified claims, and no confidential company data.** Sections marked **[STUDENT INPUT REQUIRED]** must be completed by the student using supervisor-approved facts before report submission.

---

## Mapping to AIUB CSC 4299 Report Chapters (Chapters 2–5)

### Chapter 2 — Project & Operational Context
- **Working Title:** HouseBoat Production & Operations Platform + AI-Powered Client-Brief Workflow Automation.
- **Problem Addressed:** Centralizes production projects, milestones, task ownership, team access roles, private project documents, and operational reporting in one internal web application, paired with a human-reviewed AI brief-extraction pipeline to reduce repetitive project setup work.
- **Proposed User Roles (Configurable via `apps/api/src/auth/roles.config.ts`):**
  1. **Admin (`ADMIN`)** — Manages team accounts, role assignments, account activation, and full system configuration.
  2. **Manager / Producer (`MANAGER`)** — Creates/edits/archives projects, manages milestones, assigns tasks, submits client briefs, and approves/rejects AI suggestions.
  3. **Team Member (`TEAM_MEMBER`)** — Views assigned projects, updates status on own assigned tasks, and uploads/downloads documents on assigned projects.
- **[STUDENT INPUT REQUIRED — Chapter 2]:**
  - Exact company name, department, supervisor name/title, and internship duration dates.
  - Pre-existing operational workflow and supervisor-confirmed pain points / baseline measurements (e.g., actual time spent creating project records or summarizing briefs before this system).
  - Confirmation of final role labels (`Admin`, `Manager / Producer`, `Team Member`) and retention/storage policies.

---

### Chapter 3 — System Analysis, Requirements & Architecture
- **Technology Stack (Verified in `package.json`, `apps/web/package.json`, `apps/api/package.json`):**
  - **Frontend:** Next.js `16.5.0` (App Router), React `19.3.1`, TypeScript, Tailwind CSS `4.3.5`, `lucide-react`.
  - **Backend:** NestJS `12.6.3` REST API (`/api/v1` prefix), `class-validator`, `class-transformer`, `@nestjs/jwt`, `@nestjs/throttler`, `bcryptjs`, `helmet`, `cookie-parser`.
  - **Database & ORM:** PostgreSQL `17` + Prisma `6.19.3` (`2` committed migrations in `apps/api/prisma/migrations/`).
  - **Automation & AI:** n8n webhook workflow export (`automation/n8n/houseboat-brief-intake.workflow.json`) + provider-agnostic `LLM_PROVIDER` abstraction (`MockLlmProvider` / OpenAI-compatible HTTP client) with strict schema validation (`validateBriefExtraction`).
- **Logical Architecture:**
  ```text
  Browser ──▶ Next.js UI (apps/web) ──▶ NestJS REST API (/api/v1, apps/api) ──▶ PostgreSQL (Prisma)
                                                  │
                                                  ├──▶ Private File Storage (STORAGE_PROVIDER)
                                                  └──▶ n8n Webhook / LLM Provider ──▶ AISuggestion (PENDING)
                                                                                            │
                                                                         Human Approval ◀───┘
                                                                    (Transactional Project + Tasks)
  ```
- **Architectural Boundaries Enforced:**
  - Business rules and authorization live exclusively in NestJS guards/services (`JwtAuthGuard`, `RolesGuard`), never only in UI controls.
  - AI output is treated as untrusted input: validated via DTO/schema checks, sanitized against oversized/polluted keys, and **never creates business records without explicit human approval**.

---

### Chapter 4 — Implementation: Database, API, Frontend & AI Workflow

#### 4.1 Database Schema (8 Core Entities — `apps/api/prisma/schema.prisma`)
1. `User` (`users`) — identity, `passwordHash`, `role`, `jobTitle`, `department`, `isActive`.
2. `Project` (`projects`) — `code`, `title`, `description`, `status`, `priority`, `ownerId`, `startDate`, `dueDate`, `archivedAt`.
3. `Milestone` (`milestones`) — `projectId`, `title`, `description`, `dueDate`, `status`, `sortOrder`.
4. `Task` (`tasks`) — `projectId`, `title`, `description`, `status`, `priority`, `assigneeId`, `createdById`, `dueDate`, `archivedAt`.
5. `ProjectDocument` (`project_documents`) — metadata only (`fileName`, `mimeType`, `size`, `storageKey`, `uploadedById`, `archivedAt`); file bytes stay in private storage.
6. `ActivityLog` (`activity_logs`) — `actorId`, `entityType`, `entityId`, `action`, `metadata` (JSON, including request `correlationId`).
7. `AIJob` (`ai_jobs`) — `submittedById`, `sourceName`, `idempotencyKey`, `correlationId`, `status`, `extractedData`, `errorMessage`.
8. `AISuggestion` (`ai_suggestions`) — `aiJobId`, `proposedProject`, `proposedTasks`, `reviewStatus`, `reviewedById`, `reviewedAt`, `approvedProjectId`, `reviewNotes`.

#### 4.2 Implemented REST API Modules (`apps/api/src/`)
- **Health:** `GET /api/v1/health` (public).
- **Auth (`auth/`):** `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /auth/roles`, permission check endpoints.
- **Projects & Milestones (`projects/`):** `GET /projects`, `GET /projects/owners`, `GET /projects/:id`, `POST /projects`, `PATCH /projects/:id`, `POST /projects/:id/archive`, `POST /projects/:id/restore`, `POST/PATCH/DELETE /projects/:id/milestones`.
- **Tasks (`tasks/`):** `GET /tasks` (filterable by project, assignee, status, priority, due date/overdue), `GET /tasks/:id` (with `ActivityLog` history), `POST /tasks`, `PATCH /tasks/:id` (role + assignee scoped), `POST /tasks/:id/archive`, `POST /tasks/:id/restore`.
- **Team & Profile (`team/`):** `GET /team`, `GET/PATCH /team/me`, `POST /team`, `PATCH /team/:id` (Admin role/activation management with last-admin & self-deactivation guards).
- **Documents (`documents/`):** `GET /projects/:id/documents`, `POST /projects/:id/documents` (MIME + extension + magic-byte + 10 MB validation), `GET /projects/:id/documents/:docId/download` (private stream with `nosniff` + `sandbox` headers), `POST .../archive`.
- **Dashboard (`dashboard/`):** `GET /dashboard` (live persisted KPIs, stage distribution, active projects, overdue/upcoming deadlines, recent activity).
- **Automation & AI Suggestions (`automation/`, `ai/`, `suggestions/`):** `POST /automation/brief-jobs` (idempotent + rate-limited), `POST /automation/callbacks/brief-job` (timing-safe webhook secret auth), `GET /suggestions`, `GET /suggestions/:id`, `POST /suggestions/:id/approve` (atomic Prisma transaction creating `Project` + `Milestone`s + `Task`s), `POST /suggestions/:id/reject`.

#### 4.3 Implemented Frontend Screens (`apps/web/src/app/`)
- `/login` — Light-first Sign In screen with validation & local-dev synthetic demo hint.
- `/` — Operations Overview Dashboard (live KPIs, stage bar chart, active slate, overdue/upcoming deadlines, recent activity).
- `/projects` & `/projects/[id]` — Production list (search, filters, pagination, create modal) & Detail view (milestones CRUD, linked tasks, private documents upload/preview/download).
- `/tasks` — Task List & Board views with due-date/overdue filters and activity timeline modal.
- `/team` & `/profile` — Studio Directory, Admin access controls, self-profile editor, and Access-Denied state.
- `/ai-briefs` — Brief submission, structured proposal review/edit, and explicit Approve / Reject workflow.
- `/design-system` — Interactive component & state verification showcase.

---

### Chapter 5 — Testing, Security, Deployment, Challenges & Limitations

#### 5.1 Verified Test Evidence (Executed in Phase 14)
- **TypeScript (`npm run typecheck`):** Passed (`0` errors across `@houseboat/api` and `@houseboat/web`).
- **ESLint (`npm run lint`):** Passed (`0` errors across `@houseboat/api` and `@houseboat/web`).
- **API Unit Tests (`npm --workspace=apps/api run test`):** `11` suites, `59` tests passed (`auth`, `projects`, `tasks`, `team`, `documents`, `private-storage`, `dashboard`, `automation`, `brief-extraction`, `suggestions`, `env.config`).
- **API Integration / E2E Tests (`npm --workspace=apps/api run test:e2e`):** `9` suites, `28` tests passed (`auth`, `projects`, `tasks`, `team`, `documents`, `dashboard`, `automation`, `suggestions`, `integration`).
- **Web Unit Tests (`npm --workspace=apps/web run test`):** `3` tests passed (`cn`, `enum-labels`, `roles`).
- **Production Builds:** `nest build` exited `0`; `next build` exited `0` (`10` routes).
- **Dependency Audit (`npm audit --omit=dev`):** `0` runtime vulnerabilities (`4` dev-only CLI notices in `prisma`/`@prisma/config`).

#### 5.2 Deployment & Handover Readiness (Phase 15)
- Prepared `apps/api/Dockerfile`, `apps/web/Dockerfile`, `.dockerignore`, `docker-compose.yml` (PostgreSQL 17, API, Web, optional `n8n` profile), and [docs/DEPLOYMENT_AND_HANDOVER.md](file:///Users/jahin/Desktop/houseboat/docs/DEPLOYMENT_AND_HANDOVER.md).

#### 5.3 Technical Challenges & Acquired Knowledge
- **TypeScript 6 & NestJS 12 ESM interoperability:** Configured `node --experimental-vm-modules` for Jest 30 + NestJS 12 ESM packages and explicit `rootDir`/`types` settings for TypeScript 6.
- **Untrusted LLM & File Inputs:** Implemented magic-byte + extension + MIME cross-validation for uploads, prototype-pollution/size sanitization for webhook callbacks, and strict schema validation before any AI suggestion is stored.
- **Transactional Human-in-the-Loop Approval:** Used atomic database transactions (`$transaction`) and claim-before-approve status guards to prevent duplicate project/task creation on concurrent or repeated approvals.

#### 5.4 Honest Limitations
- Automated live-browser UI verification (Chrome DevTools / Playwright) was not executed because Chrome remote debugging (`DevToolsActivePort`) was unavailable on the development host.
- Docker container builds (`docker compose build/up`) were not executed locally because Docker Desktop / Compose daemon is not installed on the host.
- Live external LLM and live n8n server runs were not executed (verified using `MockLlmProvider`, scripted failure/malformed-output tests, and local HTTP webhook round-trips).

---

## Screenshots Checklist (Use Synthetic Data Only)

Capture these screenshots from a running local instance (`npm run dev:api` + `npm run dev:web`) using synthetic accounts (`@houseboat.example`) and verify no personal/company confidential data appears:
- [ ] `01_login.png` — `/login` Sign In screen
- [ ] `02_dashboard.png` — `/` Operations Overview (KPIs, stage chart, active projects, deadlines, activity)
- [ ] `03_projects_list.png` — `/projects` populated list with filters
- [ ] `04_project_detail.png` — `/projects/[id]` milestones, tasks, and documents panel
- [ ] `05_tasks_board.png` — `/tasks` List & Board views showing overdue badge
- [ ] `06_team_and_profile.png` — `/team` & `/profile` role management and access-denied state
- [ ] `07_ai_brief_review.png` — `/ai-briefs` brief submission & human approval modal
- [ ] `08_mobile_responsive.png` — Mobile viewport (`~375px`) showing responsive drawer/cards

## Missing Evidence for Student to Supply
1. Signed company/supervisor confirmation of requirements, final role labels, and approval to include any non-synthetic screenshots (if applicable).
2. Actual internship organization profile, supervisor evaluation details, and real baseline vs. post-MVP measurements (if measured with the team).
3. Captured screenshots matching the checklist above.
