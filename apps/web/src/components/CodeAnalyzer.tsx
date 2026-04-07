import React, { useState, useEffect, useRef } from "react";
import type { AnalysisReport, AgentResult, AnalysisFinding, WsEvent } from "@swarmpilot/shared";
import { createAnalysis, useAnalysis } from "../hooks/useApi";
import { useWebSocket } from "../hooks/useWebSocket";

// ─── Icons ────────────────────────────────────────────────────

function ShieldIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}

function PackageIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

// ─── Agent config ─────────────────────────────────────────────

const AGENT_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; glowColor: string }> = {
  security: {
    label: "Security",
    icon: <ShieldIcon />,
    color: "#E040FB",
    glowColor: "rgba(224,64,251,0.3)",
  },
  quality: {
    label: "Code Quality",
    icon: <StarIcon />,
    color: "#00E5FF",
    glowColor: "rgba(0,229,255,0.3)",
  },
  performance: {
    label: "Performance",
    icon: <BoltIcon />,
    color: "#F0C040",
    glowColor: "rgba(240,192,64,0.3)",
  },
  dependencies: {
    label: "Dependencies",
    icon: <PackageIcon />,
    color: "#10F98A",
    glowColor: "rgba(16,249,138,0.3)",
  },
};

const PLACEHOLDER_AGENTS: AgentResult[] = [
  { role: "security", status: "idle", findings: [], summary: "", score: 0, durationMs: 0 },
  { role: "quality", status: "idle", findings: [], summary: "", score: 0, durationMs: 0 },
  { role: "performance", status: "idle", findings: [], summary: "", score: 0, durationMs: 0 },
  { role: "dependencies", status: "idle", findings: [], summary: "", score: 0, durationMs: 0 },
];

// ─── Status badge ─────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const config = {
    idle: { label: "Idle", className: "bg-[#1A2035] text-[#8892A4]" },
    running: { label: "Running", className: "bg-[#00E5FF]/10 text-[#00E5FF] animate-pulse" },
    completed: { label: "Completed", className: "bg-[#10F98A]/10 text-[#10F98A]" },
    failed: { label: "Failed", className: "bg-red-900/30 text-red-400" },
  }[status] ?? { label: status, className: "bg-[#1A2035] text-[#8892A4]" };

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

// ─── Severity badge ───────────────────────────────────────────

function SeverityBadge({ severity }: { severity: AnalysisFinding["severity"] }) {
  const config = {
    critical: { label: "Critical", className: "bg-red-900/40 text-red-400 border border-red-800/50" },
    warning: { label: "Warning", className: "bg-[#FF6B00]/10 text-[#FF6B00] border border-[#FF6B00]/30" },
    info: { label: "Info", className: "bg-blue-900/30 text-blue-400 border border-blue-800/50" },
  }[severity];

  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

// ─── Progress bar ─────────────────────────────────────────────

function ProgressBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A2035]">
      <div
        className="h-full rounded-full transition-all duration-700 ease-out"
        style={{
          width: `${value}%`,
          backgroundColor: color,
          boxShadow: `0 0 8px ${color}60`,
        }}
      />
    </div>
  );
}

// ─── Radial score gauge ───────────────────────────────────────

function ScoreGauge({ score }: { score: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const color =
    score >= 80 ? "#10F98A" : score >= 60 ? "#F0C040" : score >= 40 ? "#FF6B00" : "#F44336";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-36 w-36">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128">
          <circle cx="64" cy="64" r={radius} fill="none" stroke="#1A2035" strokeWidth="10" />
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-1000 ease-out"
            style={{ filter: `drop-shadow(0 0 8px ${color})` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold" style={{ color }}>
            {score}
          </span>
          <span className="text-xs text-[#8892A4]">/ 100</span>
        </div>
      </div>
      <span className="text-sm text-[#8892A4]">Overall Score</span>
    </div>
  );
}

// ─── Agent card ───────────────────────────────────────────────

function AgentCard({ agent }: { agent: AgentResult }) {
  const config = AGENT_CONFIG[agent.role];
  if (!config) return null;

  const isRunning = agent.status === "running";

  return (
    <div
      className="rounded-xl border border-[#1A2035] bg-[#111827] p-5 transition-all duration-300"
      style={
        isRunning
          ? { borderColor: config.color + "60", boxShadow: `0 0 20px ${config.glowColor}` }
          : {}
      }
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="rounded-lg p-2"
            style={{ backgroundColor: config.color + "15", color: config.color }}
          >
            {config.icon}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#F0F4FF]">{config.label}</p>
            {agent.durationMs > 0 && (
              <p className="text-xs text-[#8892A4]">{(agent.durationMs / 1000).toFixed(1)}s</p>
            )}
          </div>
        </div>
        <StatusBadge status={agent.status} />
      </div>

      <ProgressBar value={agent.status === "completed" ? 100 : agent.status === "running" ? 60 : 0} color={config.color} />

      {agent.status === "completed" && (
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-[#8892A4]">Score</span>
          <span className="text-sm font-bold" style={{ color: config.color }}>
            {agent.score}/100
          </span>
        </div>
      )}

      {agent.summary && (
        <p className="mt-2 text-xs text-[#8892A4] line-clamp-2">{agent.summary}</p>
      )}
    </div>
  );
}

// ─── Finding item ─────────────────────────────────────────────

function FindingItem({ finding }: { finding: AnalysisFinding }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <button
      type="button"
      className="w-full rounded-lg border border-[#1A2035] bg-[#0D1525] p-4 text-left transition-all duration-200 hover:border-[#1A2035]/60 hover:bg-[#111827]"
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <SeverityBadge severity={finding.severity} />
            <span className="text-sm font-medium text-[#F0F4FF]">{finding.title}</span>
          </div>
          {finding.file && (
            <p className="mt-1 font-mono text-xs text-[#8892A4]">
              {finding.file}
              {finding.line ? `:${finding.line}` : ""}
            </p>
          )}
        </div>
        <svg
          className={`h-4 w-4 flex-shrink-0 text-[#8892A4] transition-transform ${expanded ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-[#1A2035] pt-3">
          <p className="text-sm text-[#8892A4]">{finding.description}</p>
          {finding.suggestion && (
            <div className="rounded bg-[#00E5FF]/5 p-2.5">
              <p className="text-xs text-[#00E5FF]/80">
                <span className="font-semibold">Suggestion: </span>
                {finding.suggestion}
              </p>
            </div>
          )}
        </div>
      )}
    </button>
  );
}

// ─── Main component ───────────────────────────────────────────

export function CodeAnalyzer() {
  const [repoUrl, setRepoUrl] = useState("");
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [localAgents, setLocalAgents] = useState<AgentResult[]>(PLACEHOLDER_AGENTS);
  const { events, status: wsStatus } = useWebSocket();
  const { data: report, refresh } = useAnalysis(analysisId);
  const prevEventCount = useRef(0);

  // Apply WS events to local agent state for real-time updates
  useEffect(() => {
    if (events.length === prevEventCount.current) return;
    prevEventCount.current = events.length;

    const relevantEvents = events.filter((e: WsEvent) => e.sessionId === analysisId);
    if (!relevantEvents.length) return;

    const latest = relevantEvents[relevantEvents.length - 1];

    if (latest.type === "agent:started") {
      const role = latest.data.role as string;
      setLocalAgents((prev) =>
        prev.map((a) => (a.role === role ? { ...a, status: "running" } : a))
      );
    } else if (latest.type === "agent:completed") {
      void refresh();
    } else if (latest.type === "agent:failed") {
      const role = latest.data.role as string;
      setLocalAgents((prev) =>
        prev.map((a) => (a.role === role ? { ...a, status: "failed" } : a))
      );
    } else if (latest.type === "session:completed") {
      void refresh();
    }
  }, [events, analysisId, refresh]);

  // Sync report data to local agents
  useEffect(() => {
    if (report?.agents?.length) {
      setLocalAgents(report.agents);
    }
  }, [report]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    setLocalAgents(PLACEHOLDER_AGENTS);
    setAnalysisId(null);

    try {
      const result = await createAnalysis(repoUrl.trim());
      setAnalysisId(result.id);
      setLocalAgents(result.agents?.length ? result.agents : PLACEHOLDER_AGENTS);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to start analysis");
    } finally {
      setSubmitting(false);
    }
  };

  const allFindings: AnalysisFinding[] = (report?.agents ?? []).flatMap((a) => a.findings);
  const criticalCount = allFindings.filter((f) => f.severity === "critical").length;
  const warningCount = allFindings.filter((f) => f.severity === "warning").length;
  const isCompleted = report?.status === "completed";
  const isRunning = report?.status === "running" || (analysisId && !isCompleted);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#F0F4FF]">Code Analyzer</h2>
          <p className="text-sm text-[#8892A4]">4 parallel AI agents audit your repository simultaneously</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#8892A4]">
          <span
            className={`h-2 w-2 rounded-full ${
              wsStatus === "connected"
                ? "bg-[#10F98A] shadow-[0_0_6px_#10F98A]"
                : wsStatus === "connecting"
                ? "bg-[#F0C040] animate-pulse"
                : "bg-red-500"
            }`}
          />
          {wsStatus === "connected" ? "Live" : wsStatus === "connecting" ? "Connecting..." : "Offline"}
        </div>
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="flex gap-3">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[#8892A4]">
            <GithubIcon />
          </div>
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/owner/repository"
            className="w-full rounded-xl border border-[#1A2035] bg-[#0D1525] py-3 pl-10 pr-4 text-sm text-[#F0F4FF] placeholder-[#8892A4] outline-none transition-all duration-200 focus:border-[#00E5FF]/50 focus:ring-1 focus:ring-[#00E5FF]/20"
            disabled={submitting}
          />
        </div>
        <button
          type="submit"
          disabled={submitting || !repoUrl.trim()}
          className="flex items-center gap-2 rounded-xl bg-[#00E5FF] px-6 py-3 text-sm font-semibold text-[#080B14] transition-all duration-200 hover:bg-[#00E5FF]/90 hover:shadow-[0_0_20px_rgba(0,229,255,0.4)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#080B14] border-t-transparent" />
              Analyzing...
            </>
          ) : (
            "Analyze"
          )}
        </button>
      </form>

      {submitError && (
        <div className="rounded-xl border border-red-800/50 bg-red-900/20 p-4 text-sm text-red-400">
          {submitError}
        </div>
      )}

      {/* Agent cards grid */}
      {analysisId && (
        <>
          {isRunning && !isCompleted && (
            <div className="flex items-center gap-2 rounded-xl border border-[#00E5FF]/20 bg-[#00E5FF]/5 px-4 py-3">
              <span className="h-2 w-2 animate-ping rounded-full bg-[#00E5FF]" />
              <span className="text-sm text-[#00E5FF]">Agents are analyzing your repository in parallel...</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {localAgents.map((agent) => (
              <AgentCard key={agent.role} agent={agent} />
            ))}
          </div>
        </>
      )}

      {/* No analysis started empty state */}
      {!analysisId && !submitting && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1A2035] py-16 text-center">
          <div className="mb-3 rounded-full bg-[#00E5FF]/10 p-4">
            <GithubIcon />
          </div>
          <p className="text-sm font-medium text-[#F0F4FF]">Ready to analyze</p>
          <p className="mt-1 text-xs text-[#8892A4]">Enter a GitHub repository URL above to start</p>
        </div>
      )}

      {/* Results section */}
      {isCompleted && report && (
        <div className="space-y-6">
          {/* Score + summary bar */}
          <div className="flex items-center gap-6 rounded-xl border border-[#1A2035] bg-[#0D1525] p-6">
            <ScoreGauge score={report.overallScore ?? 0} />
            <div className="flex-1 space-y-3">
              <div>
                <p className="text-sm font-semibold text-[#F0F4FF]">Analysis Complete</p>
                <p className="text-xs text-[#8892A4]">{report.repoUrl}</p>
              </div>
              <div className="flex gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-red-400">{criticalCount}</p>
                  <p className="text-xs text-[#8892A4]">Critical</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-[#FF6B00]">{warningCount}</p>
                  <p className="text-xs text-[#8892A4]">Warnings</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-blue-400">
                    {allFindings.filter((f) => f.severity === "info").length}
                  </p>
                  <p className="text-xs text-[#8892A4]">Info</p>
                </div>
              </div>
            </div>
          </div>

          {/* Findings */}
          {allFindings.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#F0F4FF]">
                Findings ({allFindings.length})
              </h3>
              <div className="space-y-2">
                {allFindings
                  .sort((a, b) => {
                    const order = { critical: 0, warning: 1, info: 2 };
                    return order[a.severity] - order[b.severity];
                  })
                  .map((f, i) => (
                    <FindingItem key={i} finding={f} />
                  ))}
              </div>
            </div>
          )}

          {allFindings.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#10F98A]/20 bg-[#10F98A]/5 py-10 text-center">
              <p className="text-2xl">✓</p>
              <p className="mt-2 text-sm font-medium text-[#10F98A]">No issues found</p>
              <p className="mt-1 text-xs text-[#8892A4]">Your repository looks great!</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
