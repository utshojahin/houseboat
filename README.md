# HouseBoat — Production & Operations Platform

An internal, company-approvable web application that organises production **projects, milestones, tasks, team responsibilities and documents**, plus a **human-in-the-loop AI workflow** that turns incoming client briefs into *reviewed* structured project data.

> **Design principle:** the main application must be fully useful **without AI**. The AI workflow may *propose* data, but only an authenticated user can **approve** it into real business records.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Key Features](#2-key-features)
3. [Tech Stack](#3-tech-stack)
4. [Repository Structure](#4-repository-structure)
5. [Architectural Design](#5-architectural-design)
   - [5.1 System Context Diagram](#51-system-context-diagram)
   - [5.2 Application Container Diagram](#52-application-container-diagram)
   - [5.3 Backend Module Architecture](#53-backend-module-architecture)
   - [5.4 Deployment Architecture](#54-deployment-architecture)
6. [System Design](#6-system-design)
   - [6.1 Request Lifecycle](#61-request-lifecycle)
   - [6.2 Authentication & Authorization](#62-authentication--authorization)
   - [6.3 AI Brief Processing Workflow](#63-ai-brief-processing-workflow)
   - [6.4 State Machine](#64-state-machine)
   - [6.5 Reliability, Idempotency & Failure Handling](#65-reliability-idempotency--failure-handling)
7. [Database Design](#7-database-design)
   - [7.1 ER Diagram](#71-er-diagram)
   - [7.2 Entity Reference](#72-entity-reference)
   - [7.3 Enumerations](#73-enumerations)
   - [7.4 Indexes & Data Integrity](#74-indexes--data-integrity)
8. [API Design](#8-api-design)
9. [Frontend Design](#9-frontend-design)
10. [AI & n8n Automation](#10-ai--n8n-automation)
11. [Roles & Permissions](#11-roles--permissions)
12. [Security](#12-security)
13. [Getting Started](#13-getting-started)
14. [Environment Variables](#14-environment-variables)
15. [Testing](#15-testing)
16. [Deployment](#16-deployment)
17. [Project Documentation](#17-project-documentation)
18. [Project Status](#18-project-status)

---

## 1. Overview

HouseBoat is a two-part internship deliverable:

1. **Production & Operations Management System** — the main full-stack application (Next.js + NestJS + PostgreSQL).
2. **AI-Powered Business Workflow Automation** — an n8n / LLM workflow integrated with the main application for client-brief intake.

It is designed as a small, working **vertical slice** — not an ERP. Scope is intentionally limited to the features the company approves.

**Intended outcomes:** one organised view of active work, clear ownership & deadlines, searchable records and documents, reduced repetitive data entry through approved automation, and a traceable human-approval step for all AI-generated content.

---

## 2. Key Features

| Area | Capabilities |
|---|---|
| **Projects** | Create, view, edit, archive/restore; status, priority, owner, start/due dates; milestones; filter & search |
| **Tasks** | Create within a project, assign an owner, priority/status/due date, filter by assignee/status/priority/due date, status-change logging |
| **Team & Access** | User directory, self profile, activate/deactivate, server-enforced role-based access control |
| **Documents** | Attach files to a project or task; metadata stored separately from bytes; type/size validation; private storage; archiving |
| **Dashboard** | Live counts for active projects, open tasks, overdue tasks, upcoming deadlines, pending AI suggestions |
| **AI Briefs** | Submit a brief → validated structured extraction → **human review & approval** → project/milestones/tasks created |
| **Automation** | n8n webhook orchestration with shared-secret callback auth, idempotency, bounded retries |

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, lucide-react |
| Backend | NestJS, TypeScript, REST (`/api/v1`) |
| Database | PostgreSQL + Prisma ORM (schema & migrations) |
| Auth | JWT access token in an `httpOnly` cookie + role-based guards |
| Automation | n8n (webhook orchestration) |
| AI | Provider-agnostic LLM abstraction (offline synthetic provider + OpenAI-compatible provider) |
| Security | Helmet, CORS allow-list, rate limiting, bcryptjs, strict DTO validation |
| Testing | Jest (API unit + e2e via supertest), node:test (web unit) |
| Deployment | Docker Compose (PostgreSQL, API, Web, n8n) |

---

## 4. Repository Structure

```text
houseboat/
├── apps/
│   ├── api/                     # NestJS REST API
│   │   ├── prisma/
│   │   │   ├── schema.prisma    # Data model source of truth
│   │   │   ├── migrations/      # Versioned SQL migrations
│   │   │   └── seed.ts          # Synthetic dev seed (never in production)
│   │   ├── src/                 # Modules: auth, projects, tasks, team,
│   │   │                        #   documents, dashboard, automation,
│   │   │                        #   suggestions, ai, prisma, health, config, common
│   │   └── test/                # e2e specs (supertest)
│   └── web/                     # Next.js frontend
│       └── src/
│           ├── app/             # App Router pages
│           ├── components/      # UI, layout, feature components
│           ├── lib/             # API clients, helpers
│           └── data/            # Synthetic fixtures
├── automation/n8n/              # Exported n8n workflow + local smoke script
├── context/                     # Six project context files (brief, reqs, arch, data, design, rules)
├── prompts/                     # Staged build prompts (01–16)
├── docs/                        # Phase documentation (see §17)
├── docker-compose.yml           # Local/staging orchestration
├── .env.example                 # Environment placeholders (never commit .env)
└── PROGRESS.md                  # Build progress log
```

---

## 5. Architectural Design

### 5.1 System Context Diagram

Who and what the system interacts with.

```mermaid
flowchart LR
    subgraph Users["Users"]
        Admin["Admin"]
        Manager["Manager / Producer"]
        Member["Team Member"]
    end

    App["HouseBoat Platform<br/>(Next.js + NestJS + PostgreSQL)"]

    subgraph External["External Systems"]
        N8N["n8n Workflow Engine"]
        LLM["LLM Provider<br/>(OpenAI-compatible)"]
    end

    Admin --> App
    Manager --> App
    Member --> App

    App -- "webhook dispatch / callback" --> N8N
    N8N -- "chat completion" --> LLM
    App -- "direct extraction (dispatch disabled)" --> LLM
```

### 5.2 Application Container Diagram

The runtime containers and the boundaries between them.

```mermaid
flowchart TB
    Browser["Browser<br/>(React UI)"]

    subgraph Web["apps/web — Next.js"]
        UI["App Router pages + UI components"]
        ApiClient["lib/*-api.ts<br/>fetch with credentials"]
    end

    subgraph API["apps/api — NestJS"]
        Guards["Guards: JwtAuth → Roles → Throttler"]
        Controllers["Controllers (REST /api/v1)"]
        Services["Domain services<br/>(projects, tasks, team, documents,<br/>dashboard, automation, suggestions)"]
        AISvc["AI: brief extraction + LLM provider abstraction"]
        Prisma["Prisma service"]
        Storage["Private file storage<br/>(local disk / S3-compatible)"]
    end

    DB[("PostgreSQL")]
    N8N["n8n"]

    Browser --> UI --> ApiClient -->|"HTTPS + cookie"| Guards
    Guards --> Controllers --> Services
    Services --> Prisma --> DB
    Services --> Storage
    Services --> AISvc
    Services -->|"dispatch brief job"| N8N
    N8N -->|"signed callback"| Controllers
    AISvc -->|"chat/completions"| LLM["LLM Provider"]
```

**Boundaries**

- **Next.js** handles presentation, forms and UX only — no business rules.
- **NestJS** owns business rules, authorization and persistence.
- **PostgreSQL** is the single source of truth; **Prisma** owns schema/migrations.
- **n8n** orchestrates workflow steps and **must not bypass API authorization**.
- **LLM output is untrusted input** — always validated server-side before use.

### 5.3 Backend Module Architecture

NestJS module composition (see [app.module.ts](file:///Users/jahin/Desktop/houseboat/apps/api/src/app.module.ts)).

```mermaid
flowchart TD
    AppModule["AppModule"]

    AppModule --> ConfigModule["ConfigModule (global env)"]
    AppModule --> ThrottlerModule["ThrottlerModule (rate limit)"]
    AppModule --> PrismaModule
    AppModule --> AuthModule
    AppModule --> ProjectsModule
    AppModule --> TasksModule
    AppModule --> TeamModule
    AppModule --> DocumentsModule
    AppModule --> DashboardModule
    AppModule --> AutomationModule
    AppModule --> SuggestionsModule
    AppModule --> HealthController["HealthController"]

    AutomationModule --> AIModule["AiModule"]
    SuggestionsModule --> ProjectsModule
    SuggestionsModule --> TasksModule
    AIModule --> LLM["LlmProvider (token)"]
    LLM --> Synthetic["SyntheticLlmProvider (offline)"]
    LLM --> OpenAI["OpenAiCompatibleLlmProvider"]

    AppModule -. "global guards" .-> G1["APP_GUARD: ThrottlerGuard"]
    AuthModule -. "global guards" .-> G2["JwtAuthGuard + RolesGuard"]
    AppModule -. "middleware" .-> MW["requestIdMiddleware (all routes)"]
```

### 5.4 Deployment Architecture

Docker Compose topology (see [docker-compose.yml](file:///Users/jahin/Desktop/houseboat/docker-compose.yml)).

```mermaid
flowchart LR
    Client["Client Browser"]

    subgraph Compose["docker-compose network: houseboat_internal"]
        WebC["web :3000<br/>Next.js"]
        ApiC["api :4000<br/>NestJS"]
        PgC[("postgres :5432<br/>volume: postgres_data")]
        Vol["api_storage<br/>(private uploads)"]
        N8NC["n8n :5678<br/>profile: automation"]
    end

    Client --> WebC
    Client --> ApiC
    WebC --> ApiC
    ApiC --> PgC
    ApiC --> Vol
    ApiC -. "dispatch / callback" .-> N8NC
    N8NC -. "callback" .-> ApiC
```

- `api` waits for `postgres` health, then starts; `web` waits for `api` health.
- `n8n` is behind an optional **`automation`** profile and is only started when needed.
- Health checks: Postgres `pg_isready`, API `GET /api/v1/health`.

---

## 6. System Design

### 6.1 Request Lifecycle

Cross-cutting concerns applied to every request.

```mermaid
flowchart LR
    Req["HTTP Request"] --> Helmet["helmet (security headers)"]
    Helmet --> Cookie["cookie-parser"]
    Cookie --> CORS["CORS allow-list"]
    CORS --> Prefix["Global prefix /api/v1"]
    Prefix --> ReqId["requestIdMiddleware<br/>(x-request-id → AsyncLocalStorage)"]
    ReqId --> Throttle["ThrottlerGuard (rate limit)"]
    Throttle --> Auth["JwtAuthGuard"]
    Auth --> Roles["RolesGuard (@Roles)"]
    Roles --> Validation["ValidationPipe<br/>whitelist + forbidNonWhitelisted"]
    Validation --> Controller["Controller"]
    Controller --> Service["Domain Service"]
    Service --> Prisma["Prisma → PostgreSQL"]
    Service --> Filter["HttpExceptionFilter<br/>(consistent error JSON)"]
    Filter --> Res["HTTP Response"]
```

- **Correlation id:** every request gets an id (inbound `x-request-id` or generated UUID), echoed on the response, stored in an `AsyncLocalStorage` context, and suffixed to logs as `[req:<id>]`.
- **Validation:** `whitelist: true` + `forbidNonWhitelisted: true` reject unknown fields.
- **Errors:** the global `HttpExceptionFilter` returns a consistent shape and never leaks stack traces.

### 6.2 Authentication & Authorization

Login sets an `httpOnly`, `SameSite=Lax` cookie; guards enforce auth + roles by default (opt-out with `@Public()`).

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant W as Next.js Web
    participant A as NestJS API
    participant DB as PostgreSQL

    U->>W: Enter email + password
    W->>A: POST /api/v1/auth/login
    A->>DB: Find user by email
    DB-->>A: user (+ passwordHash)
    A->>A: bcrypt.compare(password, hash)
    alt valid & active
        A-->>W: 200 + Set-Cookie hb_access_token (httpOnly, SameSite=Lax)
        W->>A: GET /api/v1/auth/me (credentials: include)
        A-->>W: current user projection (no passwordHash)
        W-->>U: Redirect to Dashboard
    else invalid or inactive
        A-->>W: 401 Unauthorized
    end

    Note over U,A: Protected routes
    U->>W: Navigate to /projects
    W->>A: GET /api/v1/projects (cookie)
    A->>A: JwtAuthGuard → RolesGuard
    A->>DB: Query
    DB-->>A: rows
    A-->>W: 200 data
```

### 6.3 AI Brief Processing Workflow

Two mutually exclusive paths produce exactly one suggestion — chosen by the n8n dispatch result. **Only the approval endpoint creates business records.**

```mermaid
sequenceDiagram
    autonumber
    participant M as Manager
    participant API as NestJS API
    participant DB as PostgreSQL
    participant N as n8n
    participant L as LLM Provider

    M->>API: POST /automation/brief-jobs (JWT)
    API->>DB: Create AIJob (PENDING, idempotencyKey, correlationId)
    API-->>M: 201 job (duplicate: false)

    alt n8n dispatch ENABLED
        API->>N: POST brief webhook (dispatch, retries on 5xx)
        N->>L: Chat completions (optional)
        N->>API: POST /automation/callbacks/brief-job (COMPLETED + extractedData)
        API->>API: Verify x-houseboat-webhook-secret + strict schema
        API->>DB: Create AISuggestion (PENDING); AIJob COMPLETED
    else n8n dispatch DISABLED (default)
        API->>L: Inline extraction (retry ≤ 2)
        API->>API: Validate structured output
        API->>DB: Create AISuggestion (PENDING); AIJob COMPLETED
    end

    M->>API: GET /suggestions?status=PENDING
    API-->>M: Suggestion list
    M->>API: POST /suggestions/:id/approve
    API->>API: Atomic claim updateMany({ reviewStatus: PENDING })
    API->>DB: Create Project + Milestones + Tasks; suggestion APPROVED
    API-->>M: 200 created project
    M->>API: GET /dashboard
    API-->>M: Live metrics recomputed
```

### 6.4 State Machine

**AIJob** status transitions:

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> PROCESSING: dispatched to n8n
    PENDING --> COMPLETED: inline extraction succeeded
    PROCESSING --> COMPLETED: valid callback received
    PROCESSING --> FAILED: invalid output / provider error / dispatch failure
    PENDING --> FAILED: dispatch or inline extraction failed
    FAILED --> [*]
    COMPLETED --> [*]
```

**AISuggestion** review transitions:

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> APPROVED: POST /suggestions/:id/approve
    PENDING --> REJECTED: POST /suggestions/:id/reject
    PENDING --> SUPERSEDED: replaced by a newer suggestion
    APPROVED --> [*]
    REJECTED --> [*]
    SUPERSEDED --> [*]
```

### 6.5 Reliability, Idempotency & Failure Handling

| Boundary | Failure | Handling | Recovery |
|---|---|---|---|
| Submission | Duplicate `idempotencyKey` (explicit or derived SHA-256) | Returns existing job with `duplicate: true`; no new job/dispatch | Idempotent — retry the POST safely |
| API → n8n | Network error / `5xx` | 3 attempts, exponential backoff (250/500 ms); no `4xx` retry | Job → `FAILED` with safe `errorMessage`; resubmit with a new key |
| API → n8n | `4xx` (auth/validation) | Immediate abort | Fix webhook config/secret, then resubmit |
| Inline extraction | Malformed model output | Retried ≤ 2 attempts, then `INVALID_OUTPUT` | Job → `FAILED`; resubmit |
| Inline extraction | Provider unavailable | Bounded retry, then `PROVIDER_UNAVAILABLE` | Job → `FAILED`; resubmit when recovered |
| Callback | Missing/wrong `x-houseboat-webhook-secret` | `401`, no state change | Correct the secret, replay the callback |
| Callback | Malformed `extractedData` | Logged + discarded, no suggestion | n8n may retry; output must satisfy the schema |
| Callback | Duplicate callback for a job | Existing suggestion detected; no second suggestion | Safe replay (idempotent) |
| Approval | Repeated / concurrent approval | Atomic `updateMany({ reviewStatus: PENDING })` claim → `409` | Never creates a second project |
| Approval | Failure mid-creation | Best-effort rollback (delete created project, release claim to `PENDING`) | Safe to retry |

**Traceability:** `AIJob.correlationId` (indexed) and `ActivityLog.metadata.correlationId` stitch a whole flow together; boundary logs are suffixed `[req:<id>]` and never contain brief text or document contents.

---

## 7. Database Design

PostgreSQL, managed by Prisma. All primary keys are **UUIDs** (`@db.Uuid`); all timestamps are **UTC** (`@db.Timestamptz(3)`). Source of truth: [schema.prisma](file:///Users/jahin/Desktop/houseboat/apps/api/prisma/schema.prisma).

### 7.1 ER Diagram

```mermaid
erDiagram
    USER ||--o{ PROJECT : "owns"
    USER ||--o{ TASK : "assigned"
    USER ||--o{ TASK : "created"
    USER ||--o{ PROJECT_DOCUMENT : "uploaded"
    USER ||--o{ ACTIVITY_LOG : "acted"
    USER ||--o{ AI_JOB : "submitted"
    USER ||--o{ AI_SUGGESTION : "reviewed"

    PROJECT ||--o{ MILESTONE : "has"
    PROJECT ||--o{ TASK : "has"
    PROJECT ||--o{ PROJECT_DOCUMENT : "has"
    PROJECT ||--o{ AI_SUGGESTION : "approved into"

    TASK ||--o{ PROJECT_DOCUMENT : "attached to"
    AI_JOB ||--o{ AI_SUGGESTION : "produces"

    USER {
        uuid id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role
        varchar job_title
        varchar department
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    PROJECT {
        uuid id PK
        varchar code UK
        varchar title
        text description
        enum status
        enum priority
        uuid owner_id FK
        timestamptz start_date
        timestamptz due_date
        timestamptz created_at
        timestamptz updated_at
        timestamptz archived_at
    }
    MILESTONE {
        uuid id PK
        uuid project_id FK
        varchar title
        text description
        timestamptz due_date
        enum status
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }
    TASK {
        uuid id PK
        uuid project_id FK
        varchar title
        text description
        enum status
        enum priority
        uuid assignee_id FK
        uuid created_by_id FK
        timestamptz due_date
        timestamptz created_at
        timestamptz updated_at
        timestamptz archived_at
    }
    PROJECT_DOCUMENT {
        uuid id PK
        uuid project_id FK
        uuid task_id FK
        varchar file_name
        varchar mime_type
        int size
        varchar storage_key UK
        uuid uploaded_by_id FK
        timestamptz created_at
        timestamptz archived_at
    }
    ACTIVITY_LOG {
        uuid id PK
        uuid actor_id FK
        varchar entity_type
        varchar entity_id
        varchar action
        json metadata
        timestamptz created_at
    }
    AI_JOB {
        uuid id PK
        uuid submitted_by_id FK
        varchar source_name
        varchar idempotency_key UK
        varchar correlation_id
        enum status
        json extracted_data
        text error_message
        timestamptz created_at
        timestamptz updated_at
    }
    AI_SUGGESTION {
        uuid id PK
        uuid ai_job_id FK
        json proposed_project
        json proposed_tasks
        enum review_status
        uuid reviewed_by_id FK
        timestamptz reviewed_at
        uuid approved_project_id FK
        text review_notes
        timestamptz created_at
        timestamptz updated_at
    }
```

### 7.2 Entity Reference

| Entity (table) | Purpose | Key relationships | Delete behaviour |
|---|---|---|---|
| **User** (`users`) | People and their role/active state | owns projects; assigned/created tasks; uploads documents; emits activity logs; submits AI jobs; reviews suggestions | prefer deactivate (`isActive`) over delete |
| **Project** (`projects`) | A production; the top-level work unit | owner → User; has milestones, tasks, documents | `owner` **Restrict**; soft-archive via `archivedAt` |
| **Milestone** (`milestones`) | A phase within a project | → Project | **Cascade** from Project |
| **Task** (`tasks`) | A unit of work within a project | → Project; assignee → User (nullable); createdBy → User | Project **Cascade**; assignee **SetNull**; createdBy **Restrict** |
| **ProjectDocument** (`project_documents`) | File **metadata** only (bytes live in private storage) | → Project; → Task (nullable); uploader → User | Project **Cascade**; Task **SetNull**; uploader **Restrict** |
| **ActivityLog** (`activity_logs`) | Audit trail with JSON metadata | actor → User (nullable) | actor **SetNull** |
| **AIJob** (`ai_jobs`) | A brief-intake job and its status | submitter → User; has suggestions; `idempotencyKey`, `correlationId` | submitter **Restrict**; suggestions **Cascade** |
| **AISuggestion** (`ai_suggestions`) | Proposed project/tasks awaiting human review | → AIJob; reviewer → User; approved project → Project | AIJob **Cascade**; reviewer **SetNull**; approved project **SetNull** |

### 7.3 Enumerations

| Enum | Values |
|---|---|
| `UserRole` | `ADMIN`, `MANAGER`, `TEAM_MEMBER` |
| `ProjectStatus` | `PRE_PRODUCTION`, `IN_PRODUCTION`, `POST_PRODUCTION`, `ON_HOLD`, `COMPLETED`, `ARCHIVED` |
| `PriorityLevel` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `MilestoneStatus` | `PLANNED`, `IN_PROGRESS`, `COMPLETED`, `BLOCKED` |
| `TaskStatus` | `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`, `BLOCKED` |
| `AIJobStatus` | `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED` |
| `AIReviewStatus` | `PENDING`, `APPROVED`, `REJECTED`, `SUPERSEDED` |

### 7.4 Indexes & Data Integrity

Common-filter indexes are declared in the schema:

- `users`: `email` (unique), `role`, `is_active`
- `projects`: `code` (unique), `status`, `priority`, `owner_id`, `due_date`, `archived_at`
- `milestones`: `project_id`, `status`, `due_date`
- `tasks`: `project_id`, `status`, `priority`, `assignee_id`, `due_date`, `archived_at`
- `project_documents`: `project_id`, `task_id`, `uploaded_by_id`
- `activity_logs`: `actor_id`, `(entity_type, entity_id)`, `created_at`
- `ai_jobs`: `submitted_by_id`, `status`, `created_at`, `correlation_id`
- `ai_suggestions`: `ai_job_id`, `review_status`, `reviewed_by_id`

**Integrity rules:** UUID keys; foreign keys with sensible delete behaviour; **archive/deactivate over delete**; UTC storage with local-time display; file **contents never stored** in relational columns.

**Migrations:** versioned under `apps/api/prisma/migrations/` (`20261205134233_init_core_schema`, `20261205142921_add_ai_job_correlation_id`).

---

## 8. API Design

Base prefix: **`/api/v1`**. JSON bodies, DTO validation, consistent errors, `page`/`limit` pagination. All routes require auth + a role unless marked `@Public()`.

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/health` | Public | API health check |
| POST | `/auth/login` | Public (throttled) | Verify credentials, set `hb_access_token` cookie |
| POST | `/auth/logout` | Public | Clear session cookie |
| GET | `/auth/me` | Authenticated | Current user projection |
| GET | `/auth/roles` | Authenticated | Configurable role definitions |
| GET | `/auth/permissions/admin` | Admin | Guard check |
| GET | `/auth/permissions/manager` | Admin, Manager | Guard check |
| GET | `/auth/permissions/member` | Admin, Manager, Member | Guard check |
| GET | `/projects` | Authenticated | List/filter projects |
| GET | `/projects/owners` | Authenticated | Selectable project owners |
| GET | `/projects/:id` | Authenticated | Project detail |
| POST | `/projects` | Admin, Manager | Create project |
| PATCH | `/projects/:id` | Admin, Manager | Update project |
| POST | `/projects/:id/archive` \| `/restore` | Admin, Manager | Archive / restore |
| POST | `/projects/:id/milestones` | Admin, Manager | Add milestone |
| PATCH | `/projects/:id/milestones/:milestoneId` | Admin, Manager | Update milestone |
| DELETE | `/projects/:id/milestones/:milestoneId` | Admin, Manager | Delete milestone |
| GET | `/tasks` | Authenticated | List/filter tasks |
| GET | `/tasks/:id` | Authenticated | Task detail |
| POST | `/tasks` | Admin, Manager | Create task |
| PATCH | `/tasks/:id` | Authenticated (permitted fields) | Update task |
| POST | `/tasks/:id/archive` \| `/restore` | Admin, Manager | Archive / restore |
| GET | `/team` | Admin, Manager | Team directory |
| GET | `/team/me` | Authenticated | Own profile |
| PATCH | `/team/me` | Authenticated | Update own profile |
| POST | `/team` | Admin | Create member |
| PATCH | `/team/:id` | Admin | Update member / role / active state |
| GET | `/projects/:projectId/documents` | Authenticated | List documents |
| POST | `/projects/:projectId/documents` | Authenticated | Upload (validated type/size) |
| GET | `/projects/:projectId/documents/:documentId/download` | Authenticated | Private download |
| POST | `/projects/:projectId/documents/:documentId/archive` | Admin, Manager | Archive document |
| GET | `/dashboard` | Authenticated | Live metrics |
| GET | `/automation/brief-jobs` | Admin, Manager | List brief jobs |
| GET | `/automation/brief-jobs/:id` | Admin, Manager | Brief job detail |
| POST | `/automation/brief-jobs` | Admin, Manager (throttled) | Submit brief → create AI job |
| POST | `/automation/callbacks/brief-job` | Public (shared secret) | n8n completion callback |
| GET | `/suggestions` | Admin, Manager | List suggestions (filter by status) |
| GET | `/suggestions/:id` | Admin, Manager | Suggestion detail |
| POST | `/suggestions/:id/approve` | Admin, Manager | Approve → create project/milestones/tasks |
| POST | `/suggestions/:id/reject` | Admin, Manager | Reject suggestion |

---

## 9. Frontend Design

Next.js App Router. A responsive, light-first editorial SaaS aesthetic (warm off-white canvas, ocean-teal accent, 8px spacing rhythm). Every screen ships **loading, empty, error and populated** states.

```mermaid
flowchart TD
    Login["/login<br/>Sign in"] --> Shell["AppShell<br/>(sidebar + top bar, auth-gated)"]
    Shell --> Dash["/ Dashboard<br/>live metrics"]
    Shell --> Projects["/projects<br/>list, search, filters"]
    Projects --> ProjectDetail["/projects/[id]<br/>overview, milestones, tasks, documents"]
    Shell --> Tasks["/tasks<br/>board/list, filters"]
    Shell --> Team["/team<br/>directory, access"]
    Shell --> AIBriefs["/ai-briefs<br/>review & approve suggestions"]
    Shell --> Profile["/profile<br/>self profile & access"]
    Shell --> DesignSystem["/design-system<br/>UI reference"]
```

Shared UI: `badge`, `button`, `card`, `dialog`, `input`, `skeleton`, `state-panel`, `table`, `toast`; layout: `app-shell`, `breadcrumbs`, `page-header`; feature components for projects, tasks, team, documents and suggestions.

---

## 10. AI & n8n Automation

```mermaid
flowchart LR
    Manager["Manager"] -->|"POST /automation/brief-jobs"| API["NestJS API"]
    API -->|"dispatch (if enabled)"| N8N["n8n: houseboat-brief-intake"]
    N8N -->|"POST /callbacks/brief-job<br/>x-houseboat-webhook-secret"| API
    API -->|"inline extraction (if disabled)"| LLM["LlmProvider"]
    API --> Store[("AISuggestion (PENDING)")]
    Store --> Review["Manager review"]
    Review -->|"approve"| Records["Project + Milestones + Tasks"]
```

- **Provider abstraction:** `LlmProvider` token → `SyntheticLlmProvider` (deterministic, offline, default) or `OpenAiCompatibleLlmProvider` (any `/chat/completions` endpoint, JSON response mode).
- **Strict structured output:** validated with `class-validator` (`whitelist` + `forbidNonWhitelisted`); unknown fields / wrong types / over-length are rejected. Raw model text is never consumed downstream.
- **Safety:** input size limit (`AI_MAX_BRIEF_CHARS`); malformed output retried then rejected; prompt-injection defence wraps the brief in `<<<UNTRUSTED_BRIEF_START>>> … <<<UNTRUSTED_BRIEF_END>>>`; only typed schema fields are persisted; no secrets/PII logged.
- **n8n callback auth:** `@Public()` route authenticated by the `x-houseboat-webhook-secret` header (constant-time compare). Workflow export: `automation/n8n/houseboat-brief-intake.workflow.json`; local smoke script: `node automation/n8n/test-webhook.mjs`.

Details: [AI_BRIEF_PROCESSING.md](file:///Users/jahin/Desktop/houseboat/docs/AI_BRIEF_PROCESSING.md), [N8N_AUTOMATION.md](file:///Users/jahin/Desktop/houseboat/docs/N8N_AUTOMATION.md), [END_TO_END_INTEGRATION.md](file:///Users/jahin/Desktop/houseboat/docs/END_TO_END_INTEGRATION.md).

---

## 11. Roles & Permissions

Stable authorization keys live in [roles.config.ts](file:///Users/jahin/Desktop/houseboat/apps/api/src/auth/roles.config.ts); display labels are configurable via env without changing checks.

| Capability | Admin | Manager | Team Member |
|---|:---:|:---:|:---:|
| Manage users, roles & activation | ✅ | ❌ | ❌ |
| Create / edit / archive projects & milestones | ✅ | ✅ | ❌ |
| Create tasks & assign work | ✅ | ✅ | ❌ |
| Update permitted fields on assigned tasks | ✅ | ✅ | ✅ |
| Upload project documents | ✅ | ✅ | ✅ |
| Submit briefs & review AI suggestions | ✅ | ✅ | ❌ |
| View dashboard & directories | ✅ | ✅ | ✅ |

Authorization is enforced **server-side** on every route — hiding frontend controls is never the security boundary.

---

## 12. Security

- Passwords hashed with **bcryptjs** (with dummy-hash fallback for unknown emails).
- Session token in an **`httpOnly`, `SameSite=Lax`** cookie; `Authorization: Bearer` also accepted.
- **Helmet** security headers; CORS allow-list; global **rate limiting** plus strict login/AI throttling.
- Strict **DTO validation** (`whitelist`, `forbidNonWhitelisted`); DB constraints and UUID parsing.
- **Private storage** for uploads (validated type & size); no public file URLs.
- **Webhook callback** authenticated via constant-time shared-secret comparison.
- Secrets only via **environment variables**; never log passwords, tokens, brief text or document contents.
- Use **synthetic/demo data** until company approval; demo accounts are seeded only outside production.

---

## 13. Getting Started

### Prerequisites

- Node.js `>= 20`, npm `>= 10`
- PostgreSQL 17 (local or via Docker)
- Docker (optional, for Compose)

### Install

```bash
npm install
```

### Configure

```bash
cp .env.example .env
# Edit .env: set DATABASE_URL, JWT_ACCESS_SECRET, and other placeholders.
```

### Database

```bash
cd apps/api
npx prisma validate
npx prisma generate
npx prisma migrate dev       # apply migrations
npx prisma db seed           # synthetic dev data (non-production only)
```

### Run (development)

```bash
# From the repo root
npm run dev:api    # NestJS API on http://localhost:4000/api/v1
npm run dev:web    # Next.js web on http://localhost:3000
```

### Synthetic demo accounts (non-production only)

Seeded when `NODE_ENV !== production` and `ENABLE_DEV_SEED !== false`:

| Email | Role |
|---|---|
| `admin@houseboat.example` | Admin |
| `producer@houseboat.example` | Manager / Producer |
| `member@houseboat.example` | Team Member |
| `inactive@houseboat.example` | Team Member (inactive) |

Password is taken from `DEV_SEED_PASSWORD`. **Never use demo accounts or seeds in production.**

---

## 14. Environment Variables

Placeholders live in [.env.example](file:///Users/jahin/Desktop/houseboat/.env.example). Never commit `.env`.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` / `test` / `production` |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | PostgreSQL connection (pooled / direct) |
| `API_PORT`, `API_PREFIX` | API port and route prefix (`/api/v1`) |
| `CORS_ORIGIN` | Allowed browser origin(s) |
| `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN` | Access token secret (≥ 32 chars in prod) & lifetime |
| `ENABLE_DEV_SEED`, `DEV_SEED_PASSWORD` | Synthetic seed toggle & password (non-prod) |
| `ROLE_LABEL_ADMIN` / `_MANAGER` / `_TEAM_MEMBER` | Configurable role display labels |
| `NEXT_PUBLIC_API_URL` | Frontend → API base URL |
| `STORAGE_DRIVER`, `STORAGE_LOCAL_PATH`, `MAX_UPLOAD_SIZE_MB` | Private file storage & upload limit |
| `N8N_DISPATCH_ENABLED`, `N8N_WEBHOOK_BASE_URL`, `N8N_BRIEF_WEBHOOK_PATH`, `N8N_WEBHOOK_SECRET` | n8n dispatch & callback auth |
| `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`, `LLM_TIMEOUT_MS` | LLM provider configuration |
| `AI_MAX_BRIEF_CHARS` | Maximum accepted brief length |

---

## 15. Testing

```bash
npm run typecheck                 # all workspaces
npm run lint                      # all workspaces
npm test                          # API unit tests + web unit tests

# API end-to-end (supertest)
npm --workspace=apps/api run test:e2e
```

Coverage includes authentication/roles, projects & milestones, tasks, team & access, documents, dashboard, automation (dispatch, callback auth, idempotency), AI brief extraction (valid/malformed/provider-failure/oversize), suggestions approval, and a full **end-to-end integration** suite (submit → extraction → review → approval → project creation → dashboard).

---

## 16. Deployment

Docker Compose orchestrates PostgreSQL, API, Web and (optionally) n8n.

```bash
cp .env.example .env      # set real secrets
docker compose up --build             # postgres + api + web
docker compose --profile automation up --build   # include n8n
```

Health checks gate startup order; uploads persist in the `api_storage` volume. See [docker-compose.yml](file:///Users/jahin/Desktop/houseboat/docker-compose.yml) and [DEPLOYMENT_AND_HANDOVER.md](file:///Users/jahin/Desktop/houseboat/docs/DEPLOYMENT_AND_HANDOVER.md).

> Deploy only after company approval, with real secrets set, `ENABLE_DEV_SEED=false`, and object storage configured if hosting multiple API instances.

---

## 17. Project Documentation

| Document | Contents |
|---|---|
| [DATABASE_SCHEMA.md](file:///Users/jahin/Desktop/houseboat/docs/DATABASE_SCHEMA.md) | Entity refinements, migrations, commands |
| [AUTH_AND_ROLES.md](file:///Users/jahin/Desktop/houseboat/docs/AUTH_AND_ROLES.md) | Auth architecture, roles, endpoints |
| [AI_BRIEF_PROCESSING.md](file:///Users/jahin/Desktop/houseboat/docs/AI_BRIEF_PROCESSING.md) | Provider abstraction, strict output, safety |
| [N8N_AUTOMATION.md](file:///Users/jahin/Desktop/houseboat/docs/N8N_AUTOMATION.md) | Workflow, callback auth, idempotency |
| [END_TO_END_INTEGRATION.md](file:///Users/jahin/Desktop/houseboat/docs/END_TO_END_INTEGRATION.md) | Full flow, correlation IDs, failure matrix |
| [SECURITY_AND_QUALITY_AUDIT.md](file:///Users/jahin/Desktop/houseboat/docs/SECURITY_AND_QUALITY_AUDIT.md) | Security & quality review |
| [DEPLOYMENT_AND_HANDOVER.md](file:///Users/jahin/Desktop/houseboat/docs/DEPLOYMENT_AND_HANDOVER.md) | Deployment & handover |
| [REPOSITORY_AUDIT.md](file:///Users/jahin/Desktop/houseboat/docs/REPOSITORY_AUDIT.md) | Repository audit |
| [INTERNSHIP_REPORT_EVIDENCE_PACK.md](file:///Users/jahin/Desktop/houseboat/docs/INTERNSHIP_REPORT_EVIDENCE_PACK.md) | Report evidence pack |
| `context/` | Brief, requirements, architecture, data model, frontend design, engineering rules |
| [PROGRESS.md](file:///Users/jahin/Desktop/houseboat/PROGRESS.md) | Per-phase build log |

---

## 18. Project Status

**Overall:** 16/16 staged build prompts complete. See [PROGRESS.md](file:///Users/jahin/Desktop/houseboat/PROGRESS.md) for the phase-by-phase log.

**Operating rules**

- Build only what the company approves; validate requirements with the supervisor before using real workflows.
- Use synthetic/demo data in development; never place company credentials or private documents in prompts, screenshots or the repository.
- Do not claim a feature is complete until it works and is tested.
- Keep the application useful without AI; AI output always requires human approval.

---

<sub>Internal build kit for the HouseBoat Production & Operations Platform internship deliverable.</sub>
