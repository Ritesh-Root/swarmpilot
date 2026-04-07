import React, { useState } from "react";
import { CodeAnalyzer } from "./components/CodeAnalyzer";
import { ResearchAssistant } from "./components/ResearchAssistant";
import { SwarmDashboard } from "./components/SwarmDashboard";

type Tab = "analyzer" | "research" | "dashboard";

const TABS: { id: Tab; label: string; description: string; color: string; icon: React.ReactNode }[] = [
  {
    id: "analyzer",
    label: "Code Analyzer",
    description: "4 parallel audit agents",
    color: "#00E5FF",
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    ),
  },
  {
    id: "research",
    label: "Research Assistant",
    description: "Multi-angle AI research",
    color: "#10F98A",
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
    ),
  },
  {
    id: "dashboard",
    label: "Swarm Dashboard",
    description: "Real-time agent view",
    color: "#7C3AED",
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("analyzer");

  const currentTab = TABS.find((t) => t.id === activeTab)!;

  return (
    <div className="min-h-screen bg-[#080B14] text-[#F0F4FF]">
      {/* Header */}
      <header className="border-b border-[#1A2035] bg-[#080B14]/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            {/* Logo mark */}
            <div className="relative h-8 w-8">
              <div
                className="absolute inset-0 rounded-lg"
                style={{
                  background: "linear-gradient(135deg, #00E5FF 0%, #7C3AED 100%)",
                  opacity: 0.9,
                }}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                <span className="text-[#00E5FF]">Swarm</span>
                <span className="text-[#F0F4FF]">Pilot</span>
              </h1>
              <p className="text-xs text-[#8892A4] leading-none">Parallel AI Developer Workspace</p>
            </div>
          </div>

          {/* Status indicators */}
          <div className="flex items-center gap-4 text-xs text-[#8892A4]">
            <div className="hidden sm:flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10F98A] shadow-[0_0_4px_#10F98A]" />
              <span>4 agents ready</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7C3AED] shadow-[0_0_4px_#7C3AED]" />
              <span>WebSocket</span>
            </div>
          </div>
        </div>
      </header>

      {/* Tab bar */}
      <div className="border-b border-[#1A2035] bg-[#0D1525]/50">
        <div className="mx-auto max-w-7xl px-6">
          <nav className="flex gap-0" aria-label="Tabs">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-2 px-5 py-4 text-sm font-medium transition-all duration-200 ${
                    isActive ? "text-[#F0F4FF]" : "text-[#8892A4] hover:text-[#F0F4FF]/70"
                  }`}
                >
                  <span
                    className="transition-colors duration-200"
                    style={{ color: isActive ? tab.color : "inherit" }}
                  >
                    {tab.icon}
                  </span>
                  <span className="hidden sm:block">{tab.label}</span>
                  <span className="sm:hidden">{tab.label.split(" ")[0]}</span>

                  {/* Active underline */}
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 transition-all duration-300"
                    style={{
                      backgroundColor: isActive ? tab.color : "transparent",
                      boxShadow: isActive ? `0 0 8px ${tab.color}` : "none",
                    }}
                  />
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Tab description bar */}
      <div className="border-b border-[#1A2035]/50 bg-[#080B14]/30">
        <div className="mx-auto max-w-7xl px-6 py-2">
          <p className="text-xs" style={{ color: currentTab.color + "99" }}>
            {currentTab.description}
          </p>
        </div>
      </div>

      {/* Main content */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="transition-all duration-300">
          {activeTab === "analyzer" && <CodeAnalyzer />}
          {activeTab === "research" && <ResearchAssistant />}
          {activeTab === "dashboard" && <SwarmDashboard />}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1A2035] mt-16">
        <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
          <p className="text-xs text-[#8892A4]/60">SwarmPilot — Parallel AI Developer Workspace</p>
          <div className="flex items-center gap-4 text-xs text-[#8892A4]/40">
            <span>Powered by Claude</span>
            <span>•</span>
            <span>React + Vite</span>
            <span>•</span>
            <span>Tailwind CSS v4</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
