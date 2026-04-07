import React, { useState, useEffect, useRef } from "react";
import type { SwarmSession, SwarmAgent, WsEvent } from "@swarmpilot/shared";
import { API_ROUTES } from "@swarmpilot/shared";
import { useWebSocket } from "../hooks/useWebSocket";

// ─── Icons ────────────────────────────────────────────────────

function ShieldIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}

function PackageIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );
}

function GitBranchIcon() {
  return (
    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}

// ─── Agent config ─────────────────────────────────────────────

const ROLE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  security: { label: "Security", icon: <ShieldIcon />, color: "#E040FB" },
  quality: { label: "Quality", icon: <StarIcon />, color: "#00E5FF" },
  performance: { label: "Performance", icon: <BoltIcon />, color: "#F0C040" },
  dependencies: { label: "Dependencies", icon: <PackageIcon />, color: "#10F98A" },
  researcher: { label: "Researcher", icon: <SearchIcon />, color: "#FF6B00" },
};

// ─── Status dot ───────────────────────────────────────────────

function StatusDot({ status }: { status: SwarmAgent["status"] }) {
  if (status === "running") {
    return (
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10F98A] opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#10F98A]" />
      </span>
    );
  }
  const colors: Record<string, string> = {
    idle: "bg-[#8892A4]",
    completed: "bg-[#10F98A]",
    failed: "bg-red-500",
  };
  return <span className={`inline-flex h-2.5 w-2.5 rounded-full ${colors[status] ?? "bg-[#8892A4]"}`} />;
}

// ─── Progress bar ─────────────────────────────────────────────

function ProgressBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-[#1A2035]">
      <div
        className="h-full rounded-full transition-all duration-700 ease-out"
        style={{ width: `${value}%`, backgroundColor: color, boxShadow: `0 0 6px ${color}60` }}
      />
    </div>
  );
}

// ─── Agent card ───────────────────────────────────────────────

function AgentCard({ agent }: { agent: SwarmAgent }) {
  const config = ROLE_CONFIG[agent.role] ?? { label: agent.role, icon: <ActivityIcon />, color: "#8892A4" };
  const isRunning = agent.status === "running";

  const elapsed = (() => {
    const start = new Date(agent.startedAt).getTime();
    const end = agent.completedAt ? new Date(agent.completedAt).getTime() : Date.now();
    const secs = Math.floor((end - start) / 1000);
    if (secs < 60) return `${secs}s`;
    return `${Math.floor(secs / 60)}m ${secs % 60}s`;
  })();

  return (
    <div
      className="rounded-xl border border-[#1A2035] bg-[#111827] p-4 transition-all duration-300"
      style={isRunning ? { borderColor: config.color + "40", boxShadow: `0 0 16px ${config.color}20` } : {}}
    >
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="rounded-lg p-1.5"
            style={{ backgroundColor: config.color + "15", color: config.color }}
          >
            {config.icon}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#F0F4FF]">{config.label}</p>
            <div className="flex items-center gap-1 text-xs text-[#8892A4]">
              <GitBranchIcon />
              <span className="font-mono">{agent.branch}</span>
            </div>
          </div>
        </div>
        <StatusDot status={agent.status} />
      </div>

      <div className="mb-3 space-y-1">
        <p className="text-xs text-[#8892A4] line-clamp-2">{agent.currentTask}</p>
      </div>

      <ProgressBar value={agent.progress} color={config.color} />

      <div className="mt-2 flex items-center justify-between text-xs text-[#8892A4]">
        <span>{agent.progress}%</span>
        <span>{elapsed}</span>
      </div>
    </div>
  );
}

// ─── Session header ───────────────────────────────────────────

function SessionBadge({ type, status }: { type: SwarmSession["type"]; status: SwarmSession["status"] }) {
  const typeColors = { analysis: "#00E5FF", research: "#10F98A" };
  const statusConfig: Record<string, { label: string; className: string }> = {
    idle: { label: "Idle", className: "bg-[#1A2035] text-[#8892A4]" },
    running: { label: "Running", className: "bg-[#00E5FF]/10 text-[#00E5FF]" },
    completed: { label: "Done", className: "bg-[#10F98A]/10 text-[#10F98A]" },
    failed: { label: "Failed", className: "bg-red-900/30 text-red-400" },
  };

  return (
    <div className="flex items-center gap-2">
      <span
        className="rounded px-2 py-0.5 text-xs font-medium capitalize"
        style={{ backgroundColor: typeColors[type] + "15", color: typeColors[type] }}
      >
        {type}
      </span>
      <span className={`rounded px-2 py-0.5 text-xs font-medium ${statusConfig[status]?.className ?? ""}`}>
        {statusConfig[status]?.label ?? status}
      </span>
    </div>
  );
}

// ─── Activity feed item ───────────────────────────────────────

interface ActivityItem {
  id: string;
  type: string;
  message: string;
  timestamp: string;
  sessionId: string;
}

function ActivityFeedItem({ item }: { item: ActivityItem }) {
  const typeConfig: Record<string, { color: string; dot: string }> = {
    "agent:started": { color: "text-[#00E5FF]", dot: "bg-[#00E5FF]" },
    "agent:progress": { color: "text-[#8892A4]", dot: "bg-[#8892A4]" },
    "agent:completed": { color: "text-[#10F98A]", dot: "bg-[#10F98A]" },
    "agent:failed": { color: "text-red-400", dot: "bg-red-500" },
    "session:completed": { color: "text-[#7C3AED]", dot: "bg-[#7C3AED]" },
  };
  const config = typeConfig[item.type] ?? { color: "text-[#8892A4]", dot: "bg-[#8892A4]" };

  const time = new Date(item.timestamp);
  const timeStr = time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div className="flex items-start gap-3 py-2">
      <div className="mt-1.5 flex-shrink-0">
        <span className={`block h-1.5 w-1.5 rounded-full ${config.dot}`} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-xs ${config.color}`}>{item.message}</p>
        <p className="mt-0.5 font-mono text-xs text-[#8892A4]/60">{timeStr}</p>
      </div>
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1A2035] py-20 text-center">
      <div className="mb-3 rounded-full bg-[#7C3AED]/10 p-4 text-[#7C3AED]">
        <ActivityIcon />
      </div>
      <p className="text-sm font-medium text-[#F0F4FF]">No active sessions</p>
      <p className="mt-1 text-xs text-[#8892A4]">Start a code analysis or research task to see agents in action</p>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────

function wsEventToActivity(e: WsEvent): ActivityItem {
  const messages: Record<string, string> = {
    "agent:started": `Agent started in session ${e.sessionId.slice(0, 8)}`,
    "agent:progress": `Agent progress update in session ${e.sessionId.slice(0, 8)}`,
    "agent:completed": `Agent completed in session ${e.sessionId.slice(0, 8)}`,
    "agent:failed": `Agent failed in session ${e.sessionId.slice(0, 8)}`,
    "session:completed": `Session ${e.sessionId.slice(0, 8)} completed`,
  };

  // Enrich with role if available
  let message = messages[e.type] ?? `Event: ${e.type}`;
  if (e.data.role) {
    const roleLabels: Record<string, string> = {
      security: "Security agent",
      quality: "Quality agent",
      performance: "Performance agent",
      dependencies: "Dependencies agent",
      researcher: "Researcher agent",
    };
    const roleLabel = roleLabels[e.data.role as string] ?? String(e.data.role);
    const actionMap: Record<string, string> = {
      "agent:started": `${roleLabel} started`,
      "agent:progress": `${roleLabel} making progress`,
      "agent:completed": `${roleLabel} completed`,
      "agent:failed": `${roleLabel} failed`,
    };
    message = actionMap[e.type] ?? message;
  }
  if (e.type === "session:completed") {
    message = `Session completed — all agents done`;
  }

  return {
    id: `${e.sessionId}-${e.timestamp}-${e.type}`,
    type: e.type,
    message,
    timestamp: e.timestamp,
    sessionId: e.sessionId,
  };
}

export function SwarmDashboard() {
  const [sessions, setSessions] = useState<SwarmSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { events, status: wsStatus } = useWebSocket();
  const [activityFeed, setActivityFeed] = useState<ActivityItem[]>([]);
  const prevEventCount = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);

  // Initial load
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(API_ROUTES.LIST_SESSIONS);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SwarmSession[];
        setSessions(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load sessions");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  // Process WS events
  useEffect(() => {
    if (events.length === prevEventCount.current) return;
    const newEvents = events.slice(prevEventCount.current);
    prevEventCount.current = events.length;

    const newItems = newEvents.map(wsEventToActivity);
    setActivityFeed((prev) => {
      const next = [...newItems, ...prev];
      return next.slice(0, 100);
    });

    // Refresh sessions on completion events
    const hasCompletion = newEvents.some((e) =>
      e.type === "session:completed" || e.type === "agent:completed"
    );
    if (hasCompletion) {
      fetch(API_ROUTES.LIST_SESSIONS)
        .then((r) => r.json())
        .then((data) => setSessions(data as SwarmSession[]))
        .catch(() => {});
    }
  }, [events]);

  // Auto-scroll activity feed
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = 0;
    }
  }, [activityFeed]);

  const runningAgents = sessions.flatMap((s) =>
    s.agents.filter((a) => a.status === "running")
  );
  const allAgents = sessions.flatMap((s) => s.agents);
  const totalCompleted = allAgents.filter((a) => a.status === "completed").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#F0F4FF]">Swarm Dashboard</h2>
          <p className="text-sm text-[#8892A4]">Real-time view of parallel agent activity</p>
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

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#1A2035] bg-[#111827] p-4">
          <p className="text-xs text-[#8892A4]">Active Sessions</p>
          <p className="mt-1 text-2xl font-bold text-[#00E5FF]">
            {sessions.filter((s) => s.status === "running").length}
          </p>
        </div>
        <div className="rounded-xl border border-[#1A2035] bg-[#111827] p-4">
          <p className="text-xs text-[#8892A4]">Running Agents</p>
          <p className="mt-1 text-2xl font-bold text-[#10F98A]">{runningAgents.length}</p>
        </div>
        <div className="rounded-xl border border-[#1A2035] bg-[#111827] p-4">
          <p className="text-xs text-[#8892A4]">Tasks Completed</p>
          <p className="mt-1 text-2xl font-bold text-[#7C3AED]">{totalCompleted}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Sessions + agent cards (2/3 width) */}
        <div className="col-span-2 space-y-6">
          {loading && (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse space-y-3 rounded-xl border border-[#1A2035] bg-[#111827] p-5">
                  <div className="h-4 w-32 rounded bg-[#1A2035]" />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="h-24 rounded-xl bg-[#1A2035]" />
                    <div className="h-24 rounded-xl bg-[#1A2035]" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-800/50 bg-red-900/20 p-4 text-sm text-red-400">
              {error}
            </div>
          )}

          {!loading && !error && sessions.length === 0 && <EmptyState />}

          {!loading && sessions.length > 0 && (
            <div className="space-y-6">
              {sessions.map((session) => (
                <div key={session.id} className="rounded-xl border border-[#1A2035] bg-[#0D1525] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <SessionBadge type={session.type} status={session.status} />
                      </div>
                      <p className="mt-1 font-mono text-xs text-[#8892A4]">
                        Session: {session.id.slice(0, 16)}...
                      </p>
                      <p className="text-xs text-[#8892A4]/60">
                        {new Date(session.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right text-xs text-[#8892A4]">
                      <p>{session.agents.filter((a) => a.status === "completed").length}/{session.agents.length} done</p>
                    </div>
                  </div>

                  {session.agents.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3">
                      {session.agents.map((agent) => (
                        <AgentCard key={agent.id} agent={agent} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-xs text-[#8892A4]">No agents spawned yet</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity feed (1/3 width) */}
        <div className="col-span-1">
          <div className="sticky top-0 rounded-xl border border-[#1A2035] bg-[#0D1525]">
            <div className="border-b border-[#1A2035] px-4 py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="text-[#7C3AED]">
                    <ActivityIcon />
                  </div>
                  <span className="text-sm font-semibold text-[#F0F4FF]">Activity Feed</span>
                </div>
                {activityFeed.length > 0 && (
                  <span className="rounded-full bg-[#7C3AED]/20 px-2 py-0.5 text-xs text-[#7C3AED]">
                    {activityFeed.length}
                  </span>
                )}
              </div>
            </div>

            <div
              ref={feedRef}
              className="max-h-[600px] overflow-y-auto px-4 py-2 divide-y divide-[#1A2035]/50"
            >
              {activityFeed.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-xs text-[#8892A4]">No activity yet</p>
                  <p className="mt-1 text-xs text-[#8892A4]/60">Events will appear here in real time</p>
                </div>
              ) : (
                activityFeed.map((item) => (
                  <ActivityFeedItem key={item.id} item={item} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
