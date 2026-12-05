# Deployment & Operator Handover Guide (Phase 15)

## 1. Staging Deployment Prerequisites

- Docker Engine + Docker Compose v2 (`docker compose`).
- External `.env` file copied from `.env.example` (never committed to Git).
- Company/supervisor approval before deploying to any shared staging host or enabling external LLM/n8n credentials.

## 2. Required Environment Variables

| Variable | Purpose | Staging Requirement |
|---|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | PostgreSQL credentials | Strong unique password; DB not exposed on host ports in `docker-compose.yml` |
| `JWT_ACCESS_SECRET` | Signs JWT session cookies | **Required** (`>= 32` random characters); API refuses startup if missing in `production` |
| `CORS_ORIGIN` | Allowed frontend origin(s) | Exact staging web URL (comma-separated if multiple) |
| `NEXT_PUBLIC_API_URL` | API base URL baked into Next.js bundle | Public/staging URL of `/api/v1` |
| `ENABLE_DEV_SEED` | Seeds synthetic dev accounts | Forced to `"false"` in `docker-compose.yml` |
| `MAX_UPLOAD_SIZE_MB` | Upload ceiling | Default `10` MB |
| `N8N_DISPATCH_ENABLED` | Enables outbound n8n dispatch | `"false"` unless n8n profile is approved and active |
| `N8N_WEBHOOK_SECRET` | Authenticates n8n callbacks | **Required** (`>= 24` chars) when `N8N_DISPATCH_ENABLED=true` |
| `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL` | Optional LLM provider settings | External env only; leave `LLM_PROVIDER=mock` until approved |

## 3. Clean Staging Startup & Migrations

```bash
# 1. Prepare external .env from .env.example
cp .env.example .env

# 2. Build images and start PostgreSQL
docker compose build
docker compose up -d postgres

# 3. Apply committed Prisma migrations cleanly
docker compose run --rm api npx prisma migrate deploy

# 4. Start API and Web services
docker compose up -d api web

# Optional (only when automation profile is approved):
docker compose --profile automation up -d n8n
```

## 4. Health Checks & Logs

- **API health endpoint:** `GET http://localhost:4000/api/v1/health` (`{ "status": "ok", "service": "houseboat-api" }`)
- **Container health:** `docker compose ps`
- **Live logs:** `docker compose logs -f api web postgres` (correlation IDs `x-request-id` appear in API & AI logs without secrets or credentials).

## 5. Least-Privilege & Security Notes

- Both `apps/api/Dockerfile` and `apps/web/Dockerfile` run as non-root `node` user.
- PostgreSQL has no host port published in `docker-compose.yml`; only `api` reaches it over `houseboat_internal`.
- Uploaded project documents reside in the private `api_storage` volume (not served statically).
- `ENABLE_DEV_SEED` is forced `"false"` in staging/production; create the initial Admin user via a one-time supervised provisioning command or migration script before opening access.

## 6. Backup & Restore

- **Backup PostgreSQL:**
  ```bash
  docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > backup_$(date +%Y%m%d_%H%M%S).sql
  ```
- **Backup private file storage volume:**
  ```bash
  docker run --rm -v houseboat_api_storage:/data -v "$PWD":/backup alpine tar czf /backup/storage_backup.tar.gz -C /data .
  ```
- **Restore PostgreSQL:**
  ```bash
  cat backup_file.sql | docker compose exec -T postgres psql -U "$POSTGRES_USER" "$POSTGRES_DB"
  ```

## 7. Rollback Plan

1. Stop `api` and `web`: `docker compose stop api web`.
2. Restore the previous tested image tag or Git commit (`git checkout <previous-tag>`).
3. If a migration was applied and must be reverted, restore the pre-migration `pg_dump` backup taken in Section 6.
4. Rebuild/start previous images (`docker compose up -d --build api web`) and verify `GET /api/v1/health`.
