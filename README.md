# HouseBoat Internship Build Kit

A compact, staged build kit for two connected internship deliverables:

1. **Production & Operations Management System** — the main full-stack application.
2. **AI-Powered Business Workflow Automation** — an n8n/LLM workflow integrated with the main application.

## Stack
- Frontend: Next.js App Router, TypeScript, Tailwind CSS
- Backend: NestJS, REST API
- Database: PostgreSQL, Prisma
- Auth: JWT + role-based access control
- Automation: n8n
- AI: provider-agnostic LLM API integration
- Deployment: Docker Compose; deploy only after company approval

## Start here
1. Copy `context/` into the repository root.
2. Copy `prompts/` into the repository root.
3. Open `prompts/00_PROMPT_INDEX.md`.
4. Run one prompt at a time, in order. Do not paste all prompts together.
5. Keep `PROGRESS.md` updated after each prompt.

## Important operating rules
- Build only what the company approves. Validate requirements with the supervisor before using real company workflows.
- Use synthetic/demo data during development. Never place company credentials, client data, unreleased production material, or private documents in prompts or screenshots.
- Do not claim a feature is complete until it works and has been tested.
- Do not invent company facts, users, workflows, metrics, or results.
- Keep the main application useful without AI. AI output must require human review before it creates or changes business records.
- Prefer a small, working vertical slice over a large unfinished feature set.
- Ask before destructive changes, production deployment, paid API usage, or importing real data.
