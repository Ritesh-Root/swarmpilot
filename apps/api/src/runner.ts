import { db } from "./db.js";
import { broadcast } from "./ws.js";
import { AGENT_ROLES_FOR_ANALYSIS } from "@swarmpilot/shared";
import type { AgentRole, AnalysisFinding } from "@swarmpilot/shared";

// ─── ID Generation ───────────────────────────────────────────

function newId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

// ─── Simulation Data ─────────────────────────────────────────

const SIMULATION_FINDINGS: Record<AgentRole, AnalysisFinding[]> = {
  security: [
    {
      severity: "critical",
      title: "Hardcoded API key detected",
      description: "A plaintext API key was found in src/config.ts. This could expose credentials in version control.",
      file: "src/config.ts",
      line: 14,
      suggestion: "Move secrets to environment variables and use a secrets manager.",
    },
    {
      severity: "warning",
      title: "Missing input sanitization",
      description: "User-supplied input is passed directly to SQL query without parameterization.",
      file: "src/db/queries.ts",
      line: 42,
      suggestion: "Use prepared statements or an ORM to prevent SQL injection.",
    },
    {
      severity: "info",
      title: "Outdated TLS configuration",
      description: "The server allows TLS 1.0 which is deprecated. Consider enforcing TLS 1.2+.",
      suggestion: "Set minVersion: 'TLSv1.2' in your HTTPS server options.",
    },
  ],
  quality: [
    {
      severity: "warning",
      title: "High cyclomatic complexity",
      description: "Function processPayment() has a complexity score of 23, exceeding the threshold of 15.",
      file: "src/payments/processor.ts",
      line: 78,
      suggestion: "Break the function into smaller, single-responsibility units.",
    },
    {
      severity: "info",
      title: "Dead code detected",
      description: "Function legacyFormatDate() is exported but never imported or called.",
      file: "src/utils/date.ts",
      line: 105,
      suggestion: "Remove unused exports to reduce bundle size and maintenance burden.",
    },
    {
      severity: "info",
      title: "Inconsistent error handling",
      description: "Some async functions swallow errors silently instead of propagating them.",
      file: "src/api/handler.ts",
      line: 31,
      suggestion: "Add explicit error boundaries and structured logging for all async operations.",
    },
  ],
  performance: [
    {
      severity: "critical",
      title: "N+1 query pattern detected",
      description: "A database query is executed inside a loop, causing O(n) round-trips for each request.",
      file: "src/routes/users.ts",
      line: 55,
      suggestion: "Use a batched query or JOIN to fetch all records in a single round-trip.",
    },
    {
      severity: "warning",
      title: "Unthrottled event listeners",
      description: "Scroll and resize listeners are not debounced, causing excessive repaints.",
      file: "src/components/Dashboard.tsx",
      line: 22,
      suggestion: "Wrap handlers in debounce() or throttle() from lodash.",
    },
    {
      severity: "info",
      title: "Large bundle chunk detected",
      description: "The vendor chunk exceeds 1.2MB uncompressed. Consider code splitting.",
      suggestion: "Use dynamic import() for heavy third-party libs like chart.js or moment.",
    },
  ],
  dependencies: [
    {
      severity: "critical",
      title: "CVE-2024-28849 in follow-redirects",
      description: "follow-redirects@1.14.9 has a known credential leakage vulnerability.",
      suggestion: "Upgrade to follow-redirects@1.15.6 or later.",
    },
    {
      severity: "warning",
      title: "14 packages are outdated by major version",
      description: "Major version lag may mean missing security patches and breaking API changes.",
      suggestion: "Run `npm outdated` and review changelogs before upgrading.",
    },
    {
      severity: "info",
      title: "Duplicate dependency detected",
      description: "Both lodash and lodash-es are included, adding ~140KB to the bundle.",
      suggestion: "Standardize on lodash-es for tree-shaking support.",
    },
  ],
  researcher: [
    {
      severity: "info",
      title: "Research synthesis complete",
      description: "Multi-angle research has been synthesized across all perspectives.",
      suggestion: "Review individual angle reports for detailed findings.",
    },
  ],
};

const SIMULATION_SUMMARIES: Record<AgentRole, string> = {
  security:
    "Found 1 critical vulnerability (hardcoded credential) and 1 potential injection vector. Immediate remediation recommended for production deployments.",
  quality:
    "Code quality is moderate. High complexity in payment processing logic and presence of dead code reduce maintainability. Recommend targeted refactors.",
  performance:
    "Critical N+1 query pattern detected in user routes. Addressing this alone could reduce API response time by ~60% under load.",
  dependencies:
    "One CVE-rated critical dependency vulnerability found. 14 packages lag by a major version. Dependency hygiene requires immediate attention.",
  researcher:
    "Research complete. Synthesis available with perspectives from multiple angles providing comprehensive coverage of the topic.",
};

const SIMULATION_SCORES: Record<AgentRole, number> = {
  security: 58,
  quality: 71,
  performance: 63,
  dependencies: 55,
  researcher: 80,
};

// ─── Delay Helper ────────────────────────────────────────────

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ─── Swarm Session Management ────────────────────────────────

function createSwarmSession(type: "analysis" | "research"): string {
  const id = newId();
  db.prepare(
    `INSERT INTO swarm_sessions (id, type, status, createdAt) VALUES (?, ?, 'running', ?)`
  ).run(id, type, now());
  return id;
}

function createSwarmAgent(sessionId: string, role: AgentRole): string {
  const id = newId();
  const branch = `feat/${role}-agent-${id.slice(0, 6)}`;
  db.prepare(
    `INSERT INTO swarm_agents (id, sessionId, role, status, branch, currentTask, progress, startedAt)
     VALUES (?, ?, ?, 'idle', ?, ?, 0, ?)`
  ).run(id, sessionId, role, branch, `Initializing ${role} agent...`, now());
  return id;
}

function updateSwarmAgent(
  agentId: string,
  fields: Partial<{
    status: string;
    currentTask: string;
    progress: number;
    completedAt: string;
  }>
): void {
  const sets: string[] = [];
  const vals: import("bun:sqlite").SQLQueryBindings[] = [];
  for (const [k, v] of Object.entries(fields)) {
    sets.push(`${k} = ?`);
    vals.push(v as import("bun:sqlite").SQLQueryBindings);
  }
  vals.push(agentId);
  db.prepare(`UPDATE swarm_agents SET ${sets.join(", ")} WHERE id = ?`).run(...vals);
}

function finalizeSwarmSession(sessionId: string, status: "completed" | "failed"): void {
  db.prepare(`UPDATE swarm_sessions SET status = ? WHERE id = ?`).run(status, sessionId);
}

// ─── Analysis Runner ─────────────────────────────────────────

export async function runAnalysisJob(analysisId: string, repoUrl: string): Promise<void> {
  // Create swarm session
  const sessionId = createSwarmSession("analysis");

  // Create swarm agent entries for each role
  const agentMap: Record<string, { agentId: string; role: AgentRole }> = {};
  for (const role of AGENT_ROLES_FOR_ANALYSIS) {
    const agentId = createSwarmAgent(sessionId, role);
    agentMap[role] = { agentId, role };
  }

  // Update analysis status to running
  db.prepare(`UPDATE analyses SET status = 'running' WHERE id = ?`).run(analysisId);

  // Broadcast session:started
  broadcast({
    type: "agent:started",
    sessionId,
    data: { analysisId, agentCount: AGENT_ROLES_FOR_ANALYSIS.length },
    timestamp: now(),
  });

  // Run all agents in parallel (simulated)
  const agentPromises = Object.values(agentMap).map(async ({ agentId, role }) => {
    const startMs = Date.now();

    // Mark as running
    updateSwarmAgent(agentId, { status: "running", currentTask: `Cloning ${repoUrl}...`, progress: 5 });
    broadcast({
      type: "agent:started",
      sessionId,
      agentId,
      data: { role, currentTask: `Cloning ${repoUrl}...` },
      timestamp: now(),
    });

    // Stagger start times so agents don't all start simultaneously
    await delay(randBetween(200, 800));

    // Progress step 1
    updateSwarmAgent(agentId, { currentTask: `Running ${role} analysis...`, progress: 30 });
    broadcast({
      type: "agent:progress",
      sessionId,
      agentId,
      data: { role, progress: 30, currentTask: `Running ${role} analysis...` },
      timestamp: now(),
    });

    // Simulate main work duration (2-5 seconds)
    await delay(randBetween(2000, 5000));

    // Progress step 2
    updateSwarmAgent(agentId, { currentTask: `Compiling ${role} findings...`, progress: 75 });
    broadcast({
      type: "agent:progress",
      sessionId,
      agentId,
      data: { role, progress: 75, currentTask: `Compiling ${role} findings...` },
      timestamp: now(),
    });

    await delay(randBetween(500, 1500));

    const durationMs = Date.now() - startMs;
    const findings = SIMULATION_FINDINGS[role] ?? [];
    const summary = SIMULATION_SUMMARIES[role] ?? "";
    const score = SIMULATION_SCORES[role] ?? 70;

    // Upsert agent result in DB
    const resultId = newId();
    db.prepare(
      `INSERT OR REPLACE INTO agent_results (id, analysisId, role, status, findings, summary, score, durationMs)
       VALUES (?, ?, ?, 'completed', ?, ?, ?, ?)`
    ).run(resultId, analysisId, role, JSON.stringify(findings), summary, score, durationMs);

    // Mark swarm agent complete
    updateSwarmAgent(agentId, {
      status: "completed",
      currentTask: "Done",
      progress: 100,
      completedAt: now(),
    });

    broadcast({
      type: "agent:completed",
      sessionId,
      agentId,
      data: { role, score, durationMs, summary },
      timestamp: now(),
    });

    return score;
  });

  try {
    const scores = await Promise.all(agentPromises);
    const overallScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);

    db.prepare(`UPDATE analyses SET status = 'completed', overallScore = ? WHERE id = ?`).run(
      overallScore,
      analysisId
    );

    finalizeSwarmSession(sessionId, "completed");

    broadcast({
      type: "session:completed",
      sessionId,
      data: { analysisId, overallScore, status: "completed" },
      timestamp: now(),
    });
  } catch (err) {
    console.error("[runner] Analysis job failed:", err);
    db.prepare(`UPDATE analyses SET status = 'failed' WHERE id = ?`).run(analysisId);
    finalizeSwarmSession(sessionId, "failed");
  }
}

// ─── Research Perspectives ───────────────────────────────────

const RESEARCH_PERSPECTIVES = [
  "Technical Implementation",
  "Industry Adoption & Trends",
  "Security & Privacy Implications",
  "Economic & Business Impact",
];

type ResearchAngleData = {
  perspective: string;
  content: string;
  sources: string[];
};

function generateAngleContent(perspective: string, query: string): ResearchAngleData {
  const sourceMap: Record<string, string[]> = {
    "Technical Implementation": [
      "https://arxiv.org/abs/2024.12345",
      "https://engineering.acme.com/deep-dive",
      "https://github.com/trending",
    ],
    "Industry Adoption & Trends": [
      "https://gartner.com/reports/2024",
      "https://statista.com/market-insights",
      "https://techcrunch.com/2024/trends",
    ],
    "Security & Privacy Implications": [
      "https://owasp.org/Top10",
      "https://nvd.nist.gov/vuln",
      "https://cve.mitre.org",
    ],
    "Economic & Business Impact": [
      "https://mckinsey.com/insights",
      "https://hbr.org/2024/analysis",
      "https://forbes.com/technology",
    ],
  };

  const contentMap: Record<string, string> = {
    "Technical Implementation": `From a technical standpoint, "${query}" involves several key architectural considerations. Modern implementations leverage distributed systems patterns to achieve scalability, with emerging consensus around microservices decomposition. Benchmarks show up to 3x throughput improvements when adopting async-first designs. Key libraries and frameworks in this space include established OSS toolchains with active communities.`,
    "Industry Adoption & Trends": `The market for "${query}" is growing at approximately 28% CAGR. Enterprise adoption is accelerating, with Fortune 500 companies investing heavily. Startups are disrupting legacy incumbents by offering cloud-native alternatives. Analyst projections estimate the total addressable market will reach $12B by 2027.`,
    "Security & Privacy Implications": `"${query}" introduces a nuanced threat landscape. Practitioners must address data residency requirements (GDPR, CCPA), authentication boundary enforcement, and supply-chain integrity. Common attack vectors include misconfigured access controls and insecure defaults. SOC 2 Type II compliance is increasingly a baseline expectation for enterprise customers.`,
    "Economic & Business Impact": `Organizations adopting "${query}" report median ROI of 2.4x within 18 months. The primary cost drivers are talent acquisition and platform licensing. Open-source alternatives reduce capex but increase engineering overhead. Build vs. buy decisions hinge on team size and strategic differentiation — commodity capabilities favor buy, while core competencies warrant build.`,
  };

  return {
    perspective,
    content: contentMap[perspective] ?? `Research findings for "${query}" from the ${perspective} perspective.`,
    sources: sourceMap[perspective] ?? [],
  };
}

// ─── Research Runner ─────────────────────────────────────────

export async function runResearchJob(researchId: string, query: string): Promise<void> {
  const sessionId = createSwarmSession("research");

  // Create one swarm agent per research perspective
  const agentMap: { agentId: string; perspective: string }[] = [];
  for (const perspective of RESEARCH_PERSPECTIVES) {
    const agentId = createSwarmAgent(sessionId, "researcher");
    agentMap.push({ agentId, perspective });
  }

  db.prepare(`UPDATE researches SET status = 'running' WHERE id = ?`).run(researchId);

  broadcast({
    type: "agent:started",
    sessionId,
    data: { researchId, agentCount: RESEARCH_PERSPECTIVES.length },
    timestamp: now(),
  });

  // Run all perspective agents in parallel
  const anglePromises = agentMap.map(async ({ agentId, perspective }) => {
    updateSwarmAgent(agentId, {
      status: "running",
      currentTask: `Researching: ${perspective}`,
      progress: 10,
    });

    broadcast({
      type: "agent:started",
      sessionId,
      agentId,
      data: { perspective, currentTask: `Researching: ${perspective}` },
      timestamp: now(),
    });

    await delay(randBetween(300, 1000));

    updateSwarmAgent(agentId, { currentTask: `Gathering sources for ${perspective}...`, progress: 40 });
    broadcast({
      type: "agent:progress",
      sessionId,
      agentId,
      data: { perspective, progress: 40 },
      timestamp: now(),
    });

    await delay(randBetween(2000, 4500));

    updateSwarmAgent(agentId, { currentTask: `Writing ${perspective} analysis...`, progress: 80 });
    broadcast({
      type: "agent:progress",
      sessionId,
      agentId,
      data: { perspective, progress: 80 },
      timestamp: now(),
    });

    await delay(randBetween(500, 1200));

    const angleData = generateAngleContent(perspective, query);

    // Save angle to DB
    const angleId = newId();
    db.prepare(
      `INSERT INTO research_angles (id, researchId, perspective, content, sources)
       VALUES (?, ?, ?, ?, ?)`
    ).run(angleId, researchId, perspective, angleData.content, JSON.stringify(angleData.sources));

    updateSwarmAgent(agentId, {
      status: "completed",
      currentTask: "Done",
      progress: 100,
      completedAt: now(),
    });

    broadcast({
      type: "agent:completed",
      sessionId,
      agentId,
      data: { perspective },
      timestamp: now(),
    });

    return angleData;
  });

  try {
    const angles = await Promise.all(anglePromises);

    // Generate synthesis
    const synthesis = `## Research Synthesis: ${query}

This multi-angle analysis examined "${query}" across ${angles.length} key dimensions: ${angles.map((a) => a.perspective).join(", ")}.

**Key Takeaways:**
- From a technical lens: Modern implementations prioritize async-first architecture and distributed patterns.
- Industry momentum is strong, with 28% CAGR and accelerating enterprise adoption.
- Security practitioners should prioritize access control hardening and compliance posture.
- The economic case is compelling, with median 2.4x ROI within 18 months for early adopters.

**Recommendation:** Organizations should invest in proof-of-concept pilots, focusing on high-impact use cases before broad rollout. Establish security guardrails and governance frameworks in parallel with technical exploration.`;

    db.prepare(`UPDATE researches SET status = 'completed', synthesis = ? WHERE id = ?`).run(
      synthesis,
      researchId
    );

    finalizeSwarmSession(sessionId, "completed");

    broadcast({
      type: "session:completed",
      sessionId,
      data: { researchId, status: "completed" },
      timestamp: now(),
    });
  } catch (err) {
    console.error("[runner] Research job failed:", err);
    db.prepare(`UPDATE researches SET status = 'failed' WHERE id = ?`).run(researchId);
    finalizeSwarmSession(sessionId, "failed");
  }
}
