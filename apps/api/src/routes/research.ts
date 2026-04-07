import { Hono } from "hono";
import { db } from "../db.js";
import { runResearchJob } from "../runner.js";
import { CreateResearchRequest } from "@swarmpilot/shared";
import type { DbResearch, DbResearchAngle } from "../db.js";

export const researchRouter = new Hono();

// ─── POST /api/research ──────────────────────────────────────

researchRouter.post("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = CreateResearchRequest.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Validation failed", issues: parsed.error.issues }, 400);
  }

  const { query } = parsed.data;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO researches (id, query, status, createdAt) VALUES (?, ?, 'idle', ?)`
  ).run(id, query, createdAt);

  // Kick off background job — do not await
  runResearchJob(id, query).catch((err) => {
    console.error(`[research] Background job error for ${id}:`, err);
  });

  return c.json({ id, status: "idle" }, 201);
});

// ─── GET /api/research ───────────────────────────────────────

researchRouter.get("/", (c) => {
  const researches = db
    .prepare(`SELECT * FROM researches ORDER BY createdAt DESC`)
    .all() as DbResearch[];

  return c.json(
    researches.map((r) => ({
      id: r.id,
      query: r.query,
      status: r.status,
      synthesis: r.synthesis,
      createdAt: r.createdAt,
    }))
  );
});

// ─── GET /api/research/:id ───────────────────────────────────

researchRouter.get("/:id", (c) => {
  const { id } = c.req.param();

  const research = db
    .prepare(`SELECT * FROM researches WHERE id = ?`)
    .get(id) as DbResearch | undefined;

  if (!research) {
    return c.json({ error: "Research not found" }, 404);
  }

  const angles = db
    .prepare(`SELECT * FROM research_angles WHERE researchId = ?`)
    .all(id) as DbResearchAngle[];

  return c.json({
    id: research.id,
    query: research.query,
    status: research.status,
    synthesis: research.synthesis,
    createdAt: research.createdAt,
    angles: angles.map((a) => ({
      id: a.id,
      perspective: a.perspective,
      content: a.content,
      sources: JSON.parse(a.sources),
    })),
  });
});
