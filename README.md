# SwarmPilot

**Parallel AI Developer Workspace** — Built with 6 parallel AI agents via [DevSwarm](https://devswarm.ai)

SwarmPilot demonstrates the power of parallel AI-assisted development. Multiple AI agents work simultaneously on different branches of the same codebase, dramatically accelerating the software development lifecycle.

## Features

### Code Analyzer
Paste a GitHub repo URL and get parallel AI audits from 4 specialized agents:
- **Security** — vulnerabilities, hardcoded secrets, injection risks
- **Quality** — cyclomatic complexity, dead code, naming conventions  
- **Performance** — N+1 queries, memory leaks, render blocking
- **Dependencies** — outdated packages, license conflicts, CVEs

### Research Assistant
Ask a technical question and get multi-angle research from parallel agents:
- Technical deep-dive
- Practical implementations
- Comparative analysis
- Edge cases & failure modes
- Unified synthesis report

### Swarm Dashboard
Real-time visualization of parallel agent activity:
- Agent status grid with live progress
- Branch activity feed
- Session history

## Architecture

```
swarmpilot/
├── apps/
│   ├── web/              → React + Vite + Tailwind CSS v4
│   └── api/              → Hono + Bun + SQLite
├── packages/
│   ├── shared/           → Zod schemas + API contracts
│   ├── ai-engine/        → Claude API orchestration
│   └── ui/               → Shared components
├── Dockerfile
├── docker-compose.yml
└── turbo.json
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, Tailwind CSS v4, TypeScript |
| Backend | Hono, Bun, SQLite (bun:sqlite) |
| AI | Claude API (Anthropic SDK), parallel execution via Promise.all |
| Monorepo | Turborepo, Bun workspaces |
| Infrastructure | Docker, Docker Compose |

## Getting Started

### Prerequisites
- [Bun](https://bun.sh) v1.3+
- (Optional) `ANTHROPIC_API_KEY` for live AI — works without it using simulation mode

### Quick Start

```bash
# Clone
git clone https://github.com/Ritesh-Root/swarmpilot.git
cd swarmpilot

# Install
bun install

# Build shared packages
bun run build --filter=@swarmpilot/shared
bun run build --filter=@swarmpilot/ai-engine

# Start API (port 3001)
bun run --cwd apps/api src/index.ts &

# Start frontend (port 3000)
bun run --cwd apps/web dev
```

### Docker

```bash
docker compose up
```

Open http://localhost:3000

## Parallel Development Workflow

This project was built using 6 parallel AI agents via DevSwarm, each on an isolated git worktree:

| Agent | Branch | Scope |
|-------|--------|-------|
| Agent 1 | `feat/frontend` | Dashboard UI, components, hooks |
| Agent 2 | `feat/backend` | Hono API, SQLite, WebSocket, runner |
| Agent 3 | `feat/ai-engine` | Claude API orchestration, prompts |
| Agent 4 | `feat/infra` | Docker, deployment config |
| Agent 5 | `feat/docs` | README, architecture docs |
| Agent 6 | `feat/integration` | Merge orchestration, testing |

### Branch Strategy
1. Foundation commit on `main` with shared types and contracts
2. All 6 agents branch off simultaneously
3. Each agent works in isolation on its own worktree
4. Merge back in dependency order: shared → backend → ai-engine → frontend → infra → docs

## Judging Criteria Alignment

| Criteria | Weight | How SwarmPilot Delivers |
|----------|--------|----------------------|
| Parallelization | 30% | 6 simultaneous agents, parallel Promise.all AI calls, isolated worktrees |
| Product Quality | 25% | TypeScript strict, Zod validation, clean monorepo, working E2E |
| Creative Use | 25% | Meta-concept: parallel AI tool built BY parallel AI |
| Documentation | 20% | Architecture docs, workflow visualization, clear README |

## License

MIT
