# Authentication & Role-Based Access Control (Phase 03)

## 1. Architecture Summary

- **Backend (`apps/api`):** NestJS REST API under `/api/v1`.
  - Global `JwtAuthGuard` + `RolesGuard` (`APP_GUARD`) enforce authentication and role authorization on every endpoint by default unless explicitly decorated with `@Public()`.
  - Global `ThrottlerGuard` plus strict login throttling (`10` requests / `60s` on `POST /api/v1/auth/login`).
  - Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) and `HttpExceptionFilter` returning consistent JSON error payloads without leaking stack traces.
  - Passwords are verified using `bcryptjs` (`compare` against hashed `passwordHash`, plus dummy-hash fallback when an email is unknown).
  - Sessions use an `httpOnly`, `SameSite=Lax` cookie (`hb_access_token`) set by `POST /api/v1/auth/login` and cleared by `POST /api/v1/auth/logout`; `JwtAuthGuard` also accepts `Authorization: Bearer <token>`.
- **Frontend (`apps/web`):**
  - `AuthProvider` verifies the session via `GET /api/v1/auth/me` with `credentials: 'include'` and manages loading, unauthenticated redirect (`/login`), API error recovery, and authenticated states.
  - `/login` renders a light-first sign-in form with client/server validation feedback and loading state.
  - `AppShell` displays the authenticated user's name, active role badge, and working Sign Out control.

## 2. Proposed Roles & Easy Label Configuration

Stable authorization enum keys live in `apps/api/src/auth/roles.config.ts`:

| Key | Default Proposed Label | Notes |
|---|---|---|
| `ADMIN` | `Admin` | User/role configuration and full operations access |
| `MANAGER` | `Manager / Producer` | Project ownership, task assignment, AI brief approval |
| `TEAM_MEMBER` | `Team Member` | View assigned projects and update permitted task fields |

To adjust role display labels after supervisor confirmation without changing permission checks, update `ROLE_LABEL_ADMIN`, `ROLE_LABEL_MANAGER`, or `ROLE_LABEL_TEAM_MEMBER` in `.env` (or edit `ROLE_CONFIG` in `apps/api/src/auth/roles.config.ts`). The frontend reads active role definitions from `GET /api/v1/auth/roles`.

## 3. Local Development Synthetic Demo Accounts

Synthetic accounts are seeded **only** when `NODE_ENV !== 'production'` and `ENABLE_DEV_SEED !== 'false'` (never in production):

- `admin@houseboat.example` (`ADMIN`)
- `producer@houseboat.example` (`MANAGER`)
- `member@houseboat.example` (`TEAM_MEMBER`)
- `inactive@houseboat.example` (`TEAM_MEMBER`, `isActive: false` — used to test inactive-account rejection)

Set `DEV_SEED_PASSWORD` in your local `.env` (not committed) to choose the password used when seeding local development accounts. Never commit real credentials or use demo accounts in production.

## 4. Endpoints Implemented in Phase 03

- `GET /api/v1/health` (`@Public()`) — API health check.
- `POST /api/v1/auth/login` (`@Public()`, throttled) — verifies email/password and sets `hb_access_token` `httpOnly` cookie.
- `POST /api/v1/auth/logout` (`@Public()`) — clears `hb_access_token` cookie.
- `GET /api/v1/auth/me` (authenticated) — returns current active user projection (no `passwordHash`).
- `GET /api/v1/auth/roles` (authenticated) — returns configurable role definitions.
- `GET /api/v1/auth/permissions/admin` (`ADMIN`) — backend guard check endpoint.
- `GET /api/v1/auth/permissions/manager` (`ADMIN`, `MANAGER`) — backend guard check endpoint.
- `GET /api/v1/auth/permissions/member` (`ADMIN`, `MANAGER`, `TEAM_MEMBER`) — backend guard check endpoint.
