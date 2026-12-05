# Database Schema & Migrations (Phase 04)

## 1. Overview

- **Database:** PostgreSQL (`17.5` local development)
- **ORM & Migrations:** Prisma (`prisma@6.19.3`, `@prisma/client@6.19.3`)
- **Schema file:** `apps/api/prisma/schema.prisma`
- **Initial migration:** `apps/api/prisma/migrations/20261205134233_init_core_schema/migration.sql`
- **Timestamps & IDs:** All primary keys use UUID (`@db.Uuid`); all timestamps use UTC (`@db.Timestamptz(3)`).

## 2. Core Entities, Relationships & Refinements

1. **`users`** (`User`)
   - Core fields: `id`, `name`, `email` (unique), `passwordHash`, `role` (`ADMIN`, `MANAGER`, `TEAM_MEMBER`), `isActive`, `createdAt`, `updatedAt`.
   - Refinements: Added optional `jobTitle` and `department` for team directory display without altering auth contracts.
   - Relations: owns many `projects`, assigned many `tasks`, creates many `tasks`, uploads many `project_documents`, emits `activity_logs`, submits `ai_jobs`, reviews `ai_suggestions`.
   - Indexes: `email` (unique), `role`, `is_active`.

2. **`projects`** (`Project`)
   - Core fields: `id`, `title`, `description`, `status` (`PRE_PRODUCTION`, `IN_PRODUCTION`, `POST_PRODUCTION`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`), `priority` (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), `ownerId`, `startDate`, `dueDate`, `createdAt`, `updatedAt`, `archivedAt`.
   - Refinements: Added optional unique `code` (e.g. `HB-204`) for studio tracking.
   - Delete behavior: `owner` uses `onDelete: Restrict` so user deactivation is preferred over deleting owners; `archivedAt` supports soft-archiving.
   - Indexes: `code` (unique), `status`, `priority`, `owner_id`, `due_date`, `archived_at`.

3. **`milestones`** (`Milestone`)
   - Core fields: `id`, `projectId`, `title`, `description`, `dueDate`, `status` (`PLANNED`, `IN_PROGRESS`, `COMPLETED`, `BLOCKED`), `createdAt`, `updatedAt`.
   - Refinements: Added `sortOrder` (`Int`, default `0`) for deterministic phase ordering.
   - Delete behavior: `onDelete: Cascade` from `Project`.
   - Indexes: `project_id`, `status`, `due_date`.

4. **`tasks`** (`Task`)
   - Core fields: `id`, `projectId`, `title`, `description`, `status` (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`, `BLOCKED`), `priority`, `assigneeId` (nullable), `createdById`, `dueDate`, `createdAt`, `updatedAt`, `archivedAt`.
   - Delete behavior: `project` cascades; `assignee` uses `onDelete: SetNull`; `createdBy` uses `onDelete: Restrict`.
   - Indexes: `project_id`, `status`, `priority`, `assignee_id`, `due_date`, `archived_at`.

5. **`project_documents`** (`ProjectDocument`)
   - Core fields: `id`, `projectId`, `taskId` (nullable), `fileName`, `mimeType`, `size`, `storageKey` (unique), `uploadedById`, `createdAt`, `archivedAt`.
   - Stores **metadata only**; file bytes stay in private storage (`storageKey`).
   - Indexes: `project_id`, `task_id`, `uploaded_by_id`.

6. **`activity_logs`** (`ActivityLog`)
   - Core fields: `id`, `actorId` (nullable), `entityType`, `entityId`, `action`, `metadata` (`Json`), `createdAt`.
   - Indexes: `actor_id`, `(entity_type, entity_id)`, `created_at`.

7. **`ai_jobs`** (`AIJob`)
   - Core fields: `id`, `submittedById`, `sourceName`, `status` (`PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`), `extractedData` (`Json`), `errorMessage`, `createdAt`, `updatedAt`.
   - Refinements: Added optional unique `idempotencyKey` to prevent duplicate workflow submissions.
   - Indexes: `submitted_by_id`, `status`, `created_at`.

8. **`ai_suggestions`** (`AISuggestion`)
   - Core fields: `id`, `aiJobId`, `proposedProject` (`Json`), `proposedTasks` (`Json`), `reviewStatus` (`PENDING`, `APPROVED`, `REJECTED`, `SUPERSEDED`), `reviewedById` (nullable), `reviewedAt` (nullable), `createdAt`, `updatedAt`.
   - Refinements: Added optional `approvedProjectId` (links to created `Project` on human approval) and `reviewNotes`.
   - Indexes: `ai_job_id`, `review_status`, `reviewed_by_id`.

## 3. Commands

```bash
cd apps/api
npx prisma validate
npx prisma generate
npx prisma migrate dev --name init_core_schema
npx prisma db seed
```

## 4. Assumptions to Confirm with Supervisor

- Exact `ProjectStatus` and `TaskStatus` labels/stages (`PRE_PRODUCTION`, `IN_PRODUCTION`, `POST_PRODUCTION`, etc.).
- Retention policy for `ai_jobs.extracted_data` and `project_documents`.
- Local dev PostgreSQL setup uses Homebrew `postgresql@17` on port `5433` (`houseboat_dev`) via local ignored `.env` because an external PostgreSQL 17 instance occupies port `5432` and no Docker daemon is installed on the host.
