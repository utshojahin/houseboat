# Repository Audit & Monorepo Setup (Phase 01)

## 1. Initial Audit Findings

- **Existing repository contents:** `README.md`, `PROGRESS.md`, `context/` (6 specification files), and `prompts/` (prompt index + 16 staged prompts).
- **Existing framework / code:** None. No frontend, backend, database schema, or automation workflows exist yet.
- **Package manager & toolchain observed:**
  - Node.js `v26.13.0`
  - npm `11.20.0` (selected as the monorepo workspace manager; `pnpm` and `yarn` are not available in this environment)
  - Docker `29.2.0`
  - Global TypeScript compiler (`tsc` `7.0.2`)
  - Git repository: not yet initialized (no `.git/` directory present)
- **Gaps identified in Phase 01:**
  - Missing monorepo root manifest and workspace structure (`apps/web`, `apps/api`, `automation/n8n`, `docs`)
  - Missing shared TypeScript strict base configuration (`tsconfig.base.json`)
  - Missing formatting/editor baselines (`.prettierrc`, `.prettierignore`, `.editorconfig`)
  - Missing `.gitignore` and `.env.example` secret placeholders
  - Missing `apps/web` (Next.js — Phase 02), `apps/api` (NestJS + Prisma — Phases 03–04), `docker-compose.yml` (infrastructure phases), and `automation/n8n` workflows (Phase 10)

## 2. Monorepo Structure (per `context/03_ARCHITECTURE.md`)

```text
/
  apps/
    web/                 # @houseboat/web — Next.js App Router + TypeScript + Tailwind CSS (Phase 02)
    api/                 # @houseboat/api — NestJS REST API + Prisma (Phases 03–04)
  automation/
    n8n/                 # Exported n8n workflow JSON and notes (Phase 10)
  context/               # Six project context files
  prompts/               # Indexed, staged build prompts
  docs/                  # Repository audit, architecture, and handover docs
  package.json           # Root npm workspaces manifest and scripts
  tsconfig.base.json     # Shared strict TypeScript compiler options
  .prettierrc            # Code formatting rules
  .prettierignore        # Formatting exclusions
  .editorconfig          # Cross-editor whitespace/encoding rules
  .gitignore             # Secret, build, upload, and dependency exclusions
  .env.example           # Placeholder environment variables (no real secrets)
  PROGRESS.md            # Build progress tracker
```

## 3. Commands Reference

### Workspace start commands
- **Start web app (once scaffolded in Phase 02):** `npm run dev:web` (runs `npm --workspace=apps/web run dev`)
- **Start API server (once scaffolded in Phases 03–04):** `npm run dev:api` (runs `npm --workspace=apps/api run start:dev`)

### Quality & build commands
- **Build all workspaces:** `npm run build`
- **Lint all workspaces:** `npm run lint`
- **Typecheck all workspaces:** `npm run typecheck`
- **Test all workspaces:** `npm run test`
- **Format / check formatting (requires Prettier when installed):** `npm run format` / `npm run format:check`

## 4. Secrets & Hygiene

- `.env` and `.env.*` (except `.env.example`) are excluded in `.gitignore`.
- `.env.example` contains placeholder values only for PostgreSQL, NestJS API, JWT, Next.js public API URL, local private file storage, n8n webhooks, and provider-agnostic LLM configuration.
