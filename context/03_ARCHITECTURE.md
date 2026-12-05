# 03 — Architecture

## Recommended repository layout
```text
/
  apps/
    web/                 # Next.js frontend
    api/                 # NestJS REST API
  automation/
    n8n/                 # exported workflow JSON and notes
  context/               # six project context files
  prompts/               # indexed, staged build prompts
  docs/
  docker-compose.yml
  .env.example
  PROGRESS.md
```

## Logical architecture
Browser → Next.js UI → NestJS REST API → PostgreSQL  
                                      ↘ private file storage  
NestJS → n8n webhook → AI provider → validated suggestion → NestJS approval endpoint

## Boundaries
- Next.js handles presentation, forms and user experience.
- NestJS owns business rules, authorization and persistence.
- PostgreSQL is the source of truth.
- Prisma manages schema and migrations.
- n8n orchestrates workflow steps; it must not bypass API authorization.
- LLM output is untrusted input. Validate and sanitize it.
- The AI workflow may propose data, but only the authenticated application user can approve it.

## API conventions
- Prefix: `/api/v1`
- JSON request/response bodies.
- DTO validation at the API boundary.
- Consistent error shape.
- Pagination uses `page` and `limit`.
- Never expose internal stack traces or secrets to clients.

## Environment
Create `.env.example` with placeholders only. Never commit `.env`, API keys, credentials, tokens, private webhook URLs or real company data.

## Architecture decisions
Before adding infrastructure or dependencies, explain why they are needed. Prefer the simplest maintainable design. Do not introduce microservices for this MVP.
