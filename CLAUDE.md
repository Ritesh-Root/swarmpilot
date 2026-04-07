# SwarmPilot — Project Guide for AI Agents

## What is this?
SwarmPilot is a parallel AI developer workspace. It demonstrates multi-agent development using DevSwarm.

## Monorepo Structure
- `apps/web` — React frontend (Vite, Tailwind CSS v4)
- `apps/api` — Hono backend (Bun runtime)
- `packages/shared` — Zod schemas, types, API route constants (shared contract)
- `packages/ai-engine` — Claude API orchestration (parallel analysis + research)
- `packages/ui` — Shared React components

## Key Conventions
- **TypeScript strict** everywhere
- **Zod** for all validation — schemas live in `packages/shared/src/schemas.ts`
- **API routes** defined in `packages/shared/src/constants.ts` — both frontend and backend import from here
- **Bun** as runtime for backend, **Vite** for frontend bundling
- **Tailwind CSS v4** with `@import "tailwindcss"` syntax (no tailwind.config.js)
- **Design tokens**: Background `#080B14`, Surface `#0D1525`, Primary `#00E5FF`, Secondary `#7C3AED`, Success `#10F98A`

## Agent Responsibilities
Each DevSwarm agent works on its own branch. DO NOT modify files outside your scope:

### Agent 1 — Frontend (`feat/frontend`)
Scope: `apps/web/src/**` and `packages/ui/src/**`
Build: Dashboard with 3 tabs — Code Analyzer, Research Assistant, Swarm Dashboard
Import types from `@swarmpilot/shared`, call API routes from the constants.

### Agent 2 — Backend (`feat/backend`)
Scope: `apps/api/src/**`
Build: Hono routes matching `API_ROUTES` in shared constants. WebSocket for real-time updates.
Use Zod schemas from `@swarmpilot/shared` for request validation.

### Agent 3 — AI Engine (`feat/ai-engine`)
Scope: `packages/ai-engine/src/**`
Build: Parallel Claude API calls for code analysis and research.
Implement `runAnalysis()` and `runResearch()` with `Promise.all` for concurrency.

### Agent 4 — Infrastructure (`feat/infra`)
Scope: `Dockerfile`, `docker-compose.yml`, `.github/workflows/**`
Build: Docker setup, CI/CD pipeline, deployment config.

### Agent 5 — Documentation (`feat/docs`)
Scope: `docs/**`, `README.md`
Build: Architecture diagrams, API docs, setup guide.

### Agent 6 — Integration (`feat/integration`)
Scope: All files (merge orchestration)
Merge branches in order: shared → backend → ai-engine → frontend → infra → docs.
Run E2E tests after merge.

## Commands
```bash
bun install          # Install all dependencies
bun run dev          # Start all apps in dev mode
bun run build        # Build all packages
bun run type-check   # TypeScript check across monorepo
```
