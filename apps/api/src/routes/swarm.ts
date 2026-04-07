import { Hono } from "hono";
import { db } from "../db.js";
import type { DbSwarmSession, DbSwarmAgent } from "../db.js";

export const swarmRouter = new Hono();

// ─── GET /api/swarm ──────────────────────────────────────────

swarmRouter.get("/", (c) => {
  const sessions = db
    .prepare(`SELECT * FROM swarm_sessions ORDER BY createdAt DESC`)
    .all() as DbSwarmSession[];

  return c.json(
    sessions.map((s) => ({
      id: s.id,
      type: s.type,
      status: s.status,
      createdAt: s.createdAt,
    }))
  );
});

// ─── GET /api/swarm/:id ──────────────────────────────────────

swarmRouter.get("/:id", (c) => {
  const { id } = c.req.param();

  const session = db
    .prepare(`SELECT * FROM swarm_sessions WHERE id = ?`)
    .get(id) as DbSwarmSession | undefined;

  if (!session) {
    return c.json({ error: "Swarm session not found" }, 404);
  }

  const agents = db
    .prepare(`SELECT * FROM swarm_agents WHERE sessionId = ? ORDER BY startedAt ASC`)
    .all(id) as DbSwarmAgent[];

  return c.json({
    id: session.id,
    type: session.type,
    status: session.status,
    createdAt: session.createdAt,
    agents: agents.map((a) => ({
      id: a.id,
      role: a.role,
      status: a.status,
      branch: a.branch,
      currentTask: a.currentTask,
      progress: a.progress,
      startedAt: a.startedAt,
      completedAt: a.completedAt,
    })),
  });
});
