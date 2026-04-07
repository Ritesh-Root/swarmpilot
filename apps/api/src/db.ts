import { Database } from "bun:sqlite";
import { join } from "path";

const DB_PATH = process.env.DB_PATH ?? join(import.meta.dir, "../data/swarmpilot.db");

// Ensure data directory exists
const dataDir = join(import.meta.dir, "../data");
import { mkdirSync } from "fs";
try {
  mkdirSync(dataDir, { recursive: true });
} catch {}

export const db = new Database(DB_PATH, { create: true });

// Enable WAL mode for better concurrent read performance
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

// ─── Create Tables ───────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS analyses (
    id          TEXT PRIMARY KEY,
    repoUrl     TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'idle',
    overallScore REAL,
    createdAt   TEXT NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS agent_results (
    id          TEXT PRIMARY KEY,
    analysisId  TEXT NOT NULL,
    role        TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'idle',
    findings    TEXT NOT NULL DEFAULT '[]',
    summary     TEXT NOT NULL DEFAULT '',
    score       REAL NOT NULL DEFAULT 0,
    durationMs  INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (analysisId) REFERENCES analyses(id) ON DELETE CASCADE
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS researches (
    id        TEXT PRIMARY KEY,
    query     TEXT NOT NULL,
    status    TEXT NOT NULL DEFAULT 'idle',
    synthesis TEXT,
    createdAt TEXT NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS research_angles (
    id          TEXT PRIMARY KEY,
    researchId  TEXT NOT NULL,
    perspective TEXT NOT NULL,
    content     TEXT NOT NULL DEFAULT '',
    sources     TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY (researchId) REFERENCES researches(id) ON DELETE CASCADE
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS swarm_sessions (
    id        TEXT PRIMARY KEY,
    type      TEXT NOT NULL,
    status    TEXT NOT NULL DEFAULT 'idle',
    createdAt TEXT NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS swarm_agents (
    id          TEXT PRIMARY KEY,
    sessionId   TEXT NOT NULL,
    role        TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'idle',
    branch      TEXT NOT NULL DEFAULT '',
    currentTask TEXT NOT NULL DEFAULT '',
    progress    REAL NOT NULL DEFAULT 0,
    startedAt   TEXT NOT NULL,
    completedAt TEXT,
    FOREIGN KEY (sessionId) REFERENCES swarm_sessions(id) ON DELETE CASCADE
  );
`);

// ─── Typed Query Helpers ─────────────────────────────────────

export interface DbAnalysis {
  id: string;
  repoUrl: string;
  status: string;
  overallScore: number | null;
  createdAt: string;
}

export interface DbAgentResult {
  id: string;
  analysisId: string;
  role: string;
  status: string;
  findings: string;
  summary: string;
  score: number;
  durationMs: number;
}

export interface DbResearch {
  id: string;
  query: string;
  status: string;
  synthesis: string | null;
  createdAt: string;
}

export interface DbResearchAngle {
  id: string;
  researchId: string;
  perspective: string;
  content: string;
  sources: string;
}

export interface DbSwarmSession {
  id: string;
  type: string;
  status: string;
  createdAt: string;
}

export interface DbSwarmAgent {
  id: string;
  sessionId: string;
  role: string;
  status: string;
  branch: string;
  currentTask: string;
  progress: number;
  startedAt: string;
  completedAt: string | null;
}
