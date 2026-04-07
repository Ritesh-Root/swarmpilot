import { z } from "zod";

// ─── Agent Status ───────────────────────────────────────────
export const AgentStatus = z.enum([
  "idle",
  "running",
  "completed",
  "failed",
]);
export type AgentStatus = z.infer<typeof AgentStatus>;

export const AgentRole = z.enum([
  "security",
  "quality",
  "performance",
  "dependencies",
  "researcher",
]);
export type AgentRole = z.infer<typeof AgentRole>;

// ─── Code Analysis ──────────────────────────────────────────
export const AnalysisFinding = z.object({
  severity: z.enum(["critical", "warning", "info"]),
  title: z.string(),
  description: z.string(),
  file: z.string().optional(),
  line: z.number().optional(),
  suggestion: z.string().optional(),
});
export type AnalysisFinding = z.infer<typeof AnalysisFinding>;

export const AgentResult = z.object({
  role: AgentRole,
  status: AgentStatus,
  findings: z.array(AnalysisFinding),
  summary: z.string(),
  score: z.number().min(0).max(100),
  durationMs: z.number(),
});
export type AgentResult = z.infer<typeof AgentResult>;

export const AnalysisReport = z.object({
  id: z.string(),
  repoUrl: z.string().url(),
  createdAt: z.string().datetime(),
  status: AgentStatus,
  agents: z.array(AgentResult),
  overallScore: z.number().min(0).max(100).optional(),
});
export type AnalysisReport = z.infer<typeof AnalysisReport>;

// ─── Research ───────────────────────────────────────────────
export const ResearchAngle = z.object({
  perspective: z.string(),
  content: z.string(),
  sources: z.array(z.string()),
});
export type ResearchAngle = z.infer<typeof ResearchAngle>;

export const ResearchReport = z.object({
  id: z.string(),
  query: z.string(),
  createdAt: z.string().datetime(),
  status: AgentStatus,
  angles: z.array(ResearchAngle),
  synthesis: z.string().optional(),
});
export type ResearchReport = z.infer<typeof ResearchReport>;

// ─── Swarm Dashboard ───────────────────────────────────────
export const SwarmAgent = z.object({
  id: z.string(),
  role: AgentRole,
  status: AgentStatus,
  branch: z.string(),
  currentTask: z.string(),
  progress: z.number().min(0).max(100),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
});
export type SwarmAgent = z.infer<typeof SwarmAgent>;

export const SwarmSession = z.object({
  id: z.string(),
  type: z.enum(["analysis", "research"]),
  status: AgentStatus,
  agents: z.array(SwarmAgent),
  createdAt: z.string().datetime(),
});
export type SwarmSession = z.infer<typeof SwarmSession>;

// ─── API Request/Response Contracts ─────────────────────────
export const CreateAnalysisRequest = z.object({
  repoUrl: z.string().url(),
});
export type CreateAnalysisRequest = z.infer<typeof CreateAnalysisRequest>;

export const CreateResearchRequest = z.object({
  query: z.string().min(1).max(1000),
});
export type CreateResearchRequest = z.infer<typeof CreateResearchRequest>;

// ─── WebSocket Events ───────────────────────────────────────
export const WsEventType = z.enum([
  "agent:started",
  "agent:progress",
  "agent:completed",
  "agent:failed",
  "session:completed",
]);
export type WsEventType = z.infer<typeof WsEventType>;

export const WsEvent = z.object({
  type: WsEventType,
  sessionId: z.string(),
  agentId: z.string().optional(),
  data: z.record(z.unknown()),
  timestamp: z.string().datetime(),
});
export type WsEvent = z.infer<typeof WsEvent>;
