import { Hono } from "hono";
import { db } from "../db.js";
import { runAnalysisJob } from "../runner.js";
import { CreateAnalysisRequest } from "@swarmpilot/shared";
import type { DbAnalysis, DbAgentResult } from "../db.js";

export const analysisRouter = new Hono();

// ─── POST /api/analysis ──────────────────────────────────────

analysisRouter.post("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = CreateAnalysisRequest.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Validation failed", issues: parsed.error.issues }, 400);
  }

  const { repoUrl } = parsed.data;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO analyses (id, repoUrl, status, createdAt) VALUES (?, ?, 'idle', ?)`
  ).run(id, repoUrl, createdAt);

  // Kick off background job — do not await
  runAnalysisJob(id, repoUrl).catch((err) => {
    console.error(`[analysis] Background job error for ${id}:`, err);
  });

  return c.json({ id, status: "idle" }, 201);
});

// ─── GET /api/analysis ───────────────────────────────────────

analysisRouter.get("/", (c) => {
  const analyses = db
    .prepare(`SELECT * FROM analyses ORDER BY createdAt DESC`)
    .all() as DbAnalysis[];

  return c.json(
    analyses.map((a) => ({
      id: a.id,
      repoUrl: a.repoUrl,
      status: a.status,
      overallScore: a.overallScore,
      createdAt: a.createdAt,
    }))
  );
});

// ─── GET /api/analysis/:id ───────────────────────────────────

analysisRouter.get("/:id", (c) => {
  const { id } = c.req.param();

  const analysis = db
    .prepare(`SELECT * FROM analyses WHERE id = ?`)
    .get(id) as DbAnalysis | undefined;

  if (!analysis) {
    return c.json({ error: "Analysis not found" }, 404);
  }

  const agentResults = db
    .prepare(`SELECT * FROM agent_results WHERE analysisId = ?`)
    .all(id) as DbAgentResult[];

  return c.json({
    id: analysis.id,
    repoUrl: analysis.repoUrl,
    status: analysis.status,
    overallScore: analysis.overallScore,
    createdAt: analysis.createdAt,
    agents: agentResults.map((r) => ({
      id: r.id,
      role: r.role,
      status: r.status,
      findings: JSON.parse(r.findings),
      summary: r.summary,
      score: r.score,
      durationMs: r.durationMs,
    })),
  });
});
