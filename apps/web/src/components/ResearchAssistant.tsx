import { useState, useEffect, useRef } from "react";
import type { ResearchReport, ResearchAngle, WsEvent } from "@swarmpilot/shared";
import { createResearch, useResearch } from "../hooks/useApi";
import { useWebSocket } from "../hooks/useWebSocket";

// ─── Icons ────────────────────────────────────────────────────

function SearchIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
    </svg>
  );
}

// ─── Perspective colors cycling ───────────────────────────────

const PERSPECTIVE_COLORS = [
  { color: "#00E5FF", glow: "rgba(0,229,255,0.2)" },
  { color: "#7C3AED", glow: "rgba(124,58,237,0.2)" },
  { color: "#10F98A", glow: "rgba(16,249,138,0.2)" },
  { color: "#F0C040", glow: "rgba(240,192,64,0.2)" },
  { color: "#E040FB", glow: "rgba(224,64,251,0.2)" },
  { color: "#FF6B00", glow: "rgba(255,107,0,0.2)" },
];

// ─── Angle card ───────────────────────────────────────────────

function AngleCard({ angle, index, isNew }: { angle: ResearchAngle; index: number; isNew: boolean }) {
  const [expanded, setExpanded] = useState(true);
  const colorConfig = PERSPECTIVE_COLORS[index % PERSPECTIVE_COLORS.length];

  return (
    <div
      className={`rounded-xl border border-[#1A2035] bg-[#111827] transition-all duration-500 ${
        isNew ? "animate-pulse border-opacity-60" : ""
      }`}
      style={isNew ? { borderColor: colorConfig.color + "50", boxShadow: `0 0 20px ${colorConfig.glow}` } : {}}
    >
      <button
        type="button"
        className="flex w-full items-center justify-between p-5"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold"
            style={{ backgroundColor: colorConfig.color + "20", color: colorConfig.color }}
          >
            {index + 1}
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-[#F0F4FF]">{angle.perspective}</p>
            {angle.sources.length > 0 && (
              <p className="text-xs text-[#8892A4]">{angle.sources.length} source{angle.sources.length !== 1 ? "s" : ""}</p>
            )}
          </div>
        </div>
        <svg
          className={`h-4 w-4 text-[#8892A4] transition-transform ${expanded ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {expanded && (
        <div className="border-t border-[#1A2035] px-5 pb-5 pt-4">
          <p className="text-sm leading-relaxed text-[#8892A4]">{angle.content}</p>

          {angle.sources.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-[#F0F4FF]">Sources</p>
              <div className="flex flex-wrap gap-2">
                {angle.sources.map((src, si) => (
                  <a
                    key={si}
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 rounded-full border border-[#1A2035] bg-[#0D1525] px-3 py-1 text-xs text-[#8892A4] transition-all hover:border-[#00E5FF]/30 hover:text-[#00E5FF]"
                  >
                    {src.length > 40 ? src.slice(0, 40) + "..." : src}
                    <ExternalLinkIcon />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Synthesis block ──────────────────────────────────────────

function SynthesisBlock({ text }: { text: string }) {
  return (
    <div
      className="rounded-xl border border-[#7C3AED]/30 bg-gradient-to-br from-[#7C3AED]/10 to-[#00E5FF]/5 p-6"
      style={{ boxShadow: "0 0 30px rgba(124,58,237,0.15)" }}
    >
      <div className="mb-4 flex items-center gap-2">
        <div className="rounded-lg bg-[#7C3AED]/20 p-2 text-[#7C3AED]">
          <SparkleIcon />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#F0F4FF]">Synthesized Report</p>
          <p className="text-xs text-[#8892A4]">AI-generated synthesis of all perspectives</p>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-[#8892A4] whitespace-pre-wrap">{text}</p>
    </div>
  );
}

// ─── Loading angle placeholder ────────────────────────────────

function AngleSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-[#1A2035] bg-[#111827] p-5">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-full bg-[#1A2035]" />
        <div className="space-y-2">
          <div className="h-3 w-40 rounded bg-[#1A2035]" />
          <div className="h-2 w-24 rounded bg-[#1A2035]" />
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────

export function ResearchAssistant() {
  const [query, setQuery] = useState("");
  const [researchId, setResearchId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [streamedAngles, setStreamedAngles] = useState<ResearchAngle[]>([]);
  const [newAngleIndex, setNewAngleIndex] = useState<number | null>(null);
  const { events, status: wsStatus } = useWebSocket();
  const { data: report, refresh } = useResearch(researchId);
  const prevEventCount = useRef(0);
  const newAngleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Process WS events for real-time angle streaming
  useEffect(() => {
    if (events.length === prevEventCount.current) return;
    prevEventCount.current = events.length;

    const relevantEvents = events.filter((e: WsEvent) => e.sessionId === researchId);
    if (!relevantEvents.length) return;

    const latest = relevantEvents[relevantEvents.length - 1];

    if (latest.type === "agent:completed" && latest.data.angle) {
      const angle = latest.data.angle as ResearchAngle;
      setStreamedAngles((prev) => {
        const idx = prev.length;
        setNewAngleIndex(idx);
        if (newAngleTimerRef.current) clearTimeout(newAngleTimerRef.current);
        newAngleTimerRef.current = setTimeout(() => setNewAngleIndex(null), 2000);
        return [...prev, angle];
      });
    } else if (latest.type === "session:completed") {
      void refresh();
    }
  }, [events, researchId, refresh]);

  // Sync report data
  useEffect(() => {
    if (report?.angles?.length) {
      setStreamedAngles(report.angles);
    }
  }, [report]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    setStreamedAngles([]);
    setResearchId(null);

    try {
      const result = await createResearch(query.trim());
      setResearchId(result.id);
      if (result.angles?.length) setStreamedAngles(result.angles);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to start research");
    } finally {
      setSubmitting(false);
    }
  };

  const isCompleted = report?.status === "completed";
  const isRunning = researchId && !isCompleted;
  const displayAngles = report?.angles?.length ? report.angles : streamedAngles;

  const exampleQueries = [
    "What are the tradeoffs between microservices and monoliths?",
    "How does Rust's ownership model prevent memory safety issues?",
    "What is the current state of WebAssembly in production?",
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#F0F4FF]">Research Assistant</h2>
          <p className="text-sm text-[#8892A4]">Multiple AI agents research your question from different angles</p>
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
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="relative">
          <div className="pointer-events-none absolute left-3 top-3.5 text-[#8892A4]">
            <SearchIcon />
          </div>
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                void handleSubmit(e as unknown as React.FormEvent);
              }
            }}
            placeholder="Ask anything... e.g. 'What are the best practices for API rate limiting?'"
            rows={3}
            className="w-full resize-none rounded-xl border border-[#1A2035] bg-[#0D1525] py-3 pl-10 pr-4 text-sm text-[#F0F4FF] placeholder-[#8892A4] outline-none transition-all duration-200 focus:border-[#10F98A]/50 focus:ring-1 focus:ring-[#10F98A]/20"
            disabled={submitting}
          />
          <p className="absolute bottom-3 right-3 text-xs text-[#8892A4]/60">⌘ + Enter</p>
        </div>

        {!researchId && !submitting && (
          <div className="flex flex-wrap gap-2">
            {exampleQueries.map((q, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setQuery(q)}
                className="rounded-full border border-[#1A2035] bg-[#0D1525] px-3 py-1.5 text-xs text-[#8892A4] transition-all hover:border-[#10F98A]/30 hover:text-[#10F98A]"
              >
                {q.length > 50 ? q.slice(0, 50) + "..." : q}
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !query.trim()}
            className="flex items-center gap-2 rounded-xl bg-[#10F98A] px-6 py-3 text-sm font-semibold text-[#080B14] transition-all duration-200 hover:bg-[#10F98A]/90 hover:shadow-[0_0_20px_rgba(16,249,138,0.4)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#080B14] border-t-transparent" />
                Researching...
              </>
            ) : (
              <>
                <SearchIcon />
                Research
              </>
            )}
          </button>
        </div>
      </form>

      {submitError && (
        <div className="rounded-xl border border-red-800/50 bg-red-900/20 p-4 text-sm text-red-400">
          {submitError}
        </div>
      )}

      {/* Running indicator */}
      {isRunning && (
        <div className="flex items-center gap-2 rounded-xl border border-[#10F98A]/20 bg-[#10F98A]/5 px-4 py-3">
          <span className="h-2 w-2 animate-ping rounded-full bg-[#10F98A]" />
          <span className="text-sm text-[#10F98A]">
            Agents are researching from multiple perspectives...
            {displayAngles.length > 0 && (
              <span className="ml-2 font-medium">{displayAngles.length} angle{displayAngles.length !== 1 ? "s" : ""} found</span>
            )}
          </span>
        </div>
      )}

      {/* Empty state */}
      {!researchId && !submitting && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1A2035] py-16 text-center">
          <div className="mb-3 rounded-full bg-[#10F98A]/10 p-4 text-[#10F98A]">
            <BookIcon />
          </div>
          <p className="text-sm font-medium text-[#F0F4FF]">Multi-angle research</p>
          <p className="mt-1 text-xs text-[#8892A4]">Ask any question to get comprehensive research from multiple AI perspectives</p>
        </div>
      )}

      {/* Angle cards */}
      {displayAngles.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F0F4FF]">
              Research Angles ({displayAngles.length})
            </h3>
            {isRunning && (
              <div className="flex items-center gap-1.5 text-xs text-[#8892A4]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10F98A]" />
                Streaming...
              </div>
            )}
          </div>
          {displayAngles.map((angle, i) => (
            <AngleCard
              key={i}
              angle={angle}
              index={i}
              isNew={newAngleIndex === i}
            />
          ))}
          {isRunning && <AngleSkeleton />}
        </div>
      )}

      {/* Loading skeletons when starting */}
      {isRunning && displayAngles.length === 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#F0F4FF]">Research Angles</h3>
          <AngleSkeleton />
          <AngleSkeleton />
          <AngleSkeleton />
        </div>
      )}

      {/* Synthesis */}
      {isCompleted && report?.synthesis && (
        <SynthesisBlock text={report.synthesis} />
      )}

      {isCompleted && !report?.synthesis && displayAngles.length > 0 && (
        <div className="rounded-xl border border-[#7C3AED]/20 bg-[#7C3AED]/5 p-6 text-center">
          <p className="text-sm text-[#8892A4]">Research complete — {displayAngles.length} perspectives analyzed</p>
        </div>
      )}
    </div>
  );
}
