// API Routes — single source of truth for frontend and backend
export const API_ROUTES = {
  // Analysis
  CREATE_ANALYSIS: "/api/analysis",
  GET_ANALYSIS: "/api/analysis/:id",
  LIST_ANALYSES: "/api/analysis",

  // Research
  CREATE_RESEARCH: "/api/research",
  GET_RESEARCH: "/api/research/:id",
  LIST_RESEARCHES: "/api/research",

  // Swarm
  GET_SESSION: "/api/swarm/:id",
  LIST_SESSIONS: "/api/swarm",

  // WebSocket
  WS: "/ws",
} as const;

export const AGENT_ROLES_FOR_ANALYSIS = [
  "security",
  "quality",
  "performance",
  "dependencies",
] as const;

export const DEFAULT_AGENT_COUNT = 4;
export const MAX_CONCURRENT_AGENTS = 6;
export const WS_HEARTBEAT_INTERVAL_MS = 30_000;
