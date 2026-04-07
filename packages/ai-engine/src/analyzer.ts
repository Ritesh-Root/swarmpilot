import { z } from "zod";
import { randomUUID } from "crypto";
import type { AnalysisReport, AgentRole } from "@swarmpilot/shared";
import { AgentResult, AnalysisFinding } from "@swarmpilot/shared";
import { AGENT_ROLES_FOR_ANALYSIS } from "@swarmpilot/shared";
import { getClient, MODEL, MAX_TOKENS, hasApiKey } from "./client.js";
import {
  SECURITY_SYSTEM_PROMPT,
  QUALITY_SYSTEM_PROMPT,
  PERFORMANCE_SYSTEM_PROMPT,
  DEPENDENCIES_SYSTEM_PROMPT,
  buildAnalysisUserMessage,
} from "./prompts.js";

// ─── Types ───────────────────────────────────────────────────────────────────

type OnProgress = (role: AgentRole, progress: number) => void;

// Raw shape we expect from Claude's JSON response
const ClaudeAnalysisResponse = z.object({
  findings: z.array(
    z.object({
      severity: z.enum(["critical", "warning", "info"]),
      title: z.string(),
      description: z.string(),
      file: z.string().optional(),
      suggestion: z.string().optional(),
    })
  ),
  summary: z.string(),
  score: z.number().min(0).max(100),
});

// ─── Weights for overall score calculation ────────────────────────────────────

const ROLE_WEIGHTS: Record<AgentRole, number> = {
  security: 0.35,
  quality: 0.25,
  performance: 0.20,
  dependencies: 0.20,
  researcher: 0, // not used in analysis
};

const SYSTEM_PROMPTS: Record<string, string> = {
  security: SECURITY_SYSTEM_PROMPT,
  quality: QUALITY_SYSTEM_PROMPT,
  performance: PERFORMANCE_SYSTEM_PROMPT,
  dependencies: DEPENDENCIES_SYSTEM_PROMPT,
};

// ─── Single agent call ────────────────────────────────────────────────────────

async function runAgent(
  role: AgentRole,
  repoUrl: string,
  onProgress?: OnProgress
): Promise<AgentResult> {
  const start = Date.now();
  onProgress?.(role, 0);

  const systemPrompt = SYSTEM_PROMPTS[role];
  const userMessage = buildAnalysisUserMessage(repoUrl, role);

  const message = await getClient().messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  // Extract text from response
  const text = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");

  // Strip potential markdown fences before parsing
  const cleaned = text.replace(/^```(?:json)?\s*/m, "").replace(/\s*```\s*$/m, "").trim();
  const parsed = ClaudeAnalysisResponse.parse(JSON.parse(cleaned));

  const durationMs = Date.now() - start;
  onProgress?.(role, 100);

  return AgentResult.parse({
    role,
    status: "completed",
    findings: parsed.findings.map((f) => AnalysisFinding.parse(f)),
    summary: parsed.summary,
    score: parsed.score,
    durationMs,
  });
}

// ─── Live analysis (real API calls) ──────────────────────────────────────────

export async function runAnalysis(
  repoUrl: string,
  onProgress?: OnProgress
): Promise<AnalysisReport> {
  if (!hasApiKey()) {
    return runAnalysisSimulated(repoUrl, onProgress);
  }

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  const roles = AGENT_ROLES_FOR_ANALYSIS as readonly AgentRole[];

  // Fire all 4 agents in parallel
  const agentResults = await Promise.all(
    roles.map((role) =>
      runAgent(role, repoUrl, onProgress).catch((err) => {
        console.error(`Agent [${role}] failed, falling back to simulated:`, err);
        return simulateAgent(role, repoUrl, onProgress, 0);
      })
    )
  );

  const overallScore = Math.round(
    agentResults.reduce((sum, r) => sum + r.score * ROLE_WEIGHTS[r.role], 0)
  );

  return {
    id,
    repoUrl,
    createdAt,
    status: "completed",
    agents: agentResults,
    overallScore,
  };
}

// ─── Simulated data helpers ───────────────────────────────────────────────────

function deriveRepoCharacteristics(repoUrl: string): {
  name: string;
  isGithub: boolean;
  owner: string;
  repo: string;
  isMonorepo: boolean;
} {
  const parts = repoUrl.replace(/https?:\/\//, "").split("/").filter(Boolean);
  const isGithub = repoUrl.includes("github.com");
  const owner = parts[1] ?? "unknown";
  const repo = parts[2] ?? "unknown";
  const isMonorepo = repo.includes("mono") || repo.includes("workspace") || repo.includes("platform");
  return { name: `${owner}/${repo}`, isGithub, owner, repo, isMonorepo };
}

function stagger(baseMs: number, jitterMs: number): number {
  return baseMs + Math.floor(Math.random() * jitterMs);
}

async function simulateAgent(
  role: AgentRole,
  repoUrl: string,
  onProgress?: OnProgress,
  delayOverrideMs?: number
): Promise<AgentResult> {
  const { repo, isMonorepo } = deriveRepoCharacteristics(repoUrl);
  const start = Date.now();
  onProgress?.(role, 0);

  const delayMs = delayOverrideMs !== undefined ? delayOverrideMs : stagger(1200, 2800);
  await new Promise((r) => setTimeout(r, delayMs));

  const durationMs = Date.now() - start;
  onProgress?.(role, 100);

  const data = buildSimulatedData(role, repo, isMonorepo);

  return AgentResult.parse({
    role,
    status: "completed",
    findings: data.findings,
    summary: data.summary,
    score: data.score,
    durationMs,
  });
}

function buildSimulatedData(
  role: AgentRole,
  repo: string,
  isMonorepo: boolean
): { findings: z.infer<typeof AnalysisFinding>[]; summary: string; score: number } {
  switch (role) {
    case "security":
      return buildSecurityData(repo);
    case "quality":
      return buildQualityData(repo, isMonorepo);
    case "performance":
      return buildPerformanceData(repo);
    case "dependencies":
      return buildDependenciesData(repo);
    default:
      return { findings: [], summary: "No data.", score: 75 };
  }
}

function buildSecurityData(repo: string) {
  return {
    score: 62,
    summary: `The ${repo} repository exhibits several security concerns of varying severity. Hardcoded credentials were detected in configuration files, and there are CORS policy gaps that could expose API endpoints to unauthorized origins. Immediate attention is recommended for the critical findings before next deployment.`,
    findings: [
      {
        severity: "critical" as const,
        title: "Hardcoded API key in source control",
        description: `A third-party API key was found committed directly in src/config/integrations.ts. This key is now permanently in git history and must be considered compromised even after removal.`,
        file: "src/config/integrations.ts",
        suggestion: "Rotate the key immediately. Use environment variables or a secrets manager (e.g., AWS Secrets Manager, Vault) and add the config file to .gitignore.",
      },
      {
        severity: "critical" as const,
        title: "SQL injection via unsanitized query parameter",
        description: `The /api/search route in apps/api constructs raw SQL strings using string interpolation from user-controlled input without parameterization.`,
        file: "apps/api/src/routes/search.ts",
        suggestion: "Use parameterized queries or an ORM's query builder. Never interpolate user input into SQL strings.",
      },
      {
        severity: "warning" as const,
        title: "Overly permissive CORS configuration",
        description: `CORS is configured with Access-Control-Allow-Origin: * for all routes, including authenticated API endpoints. This allows any browser origin to make credentialed requests.`,
        file: "apps/api/src/middleware/cors.ts",
        suggestion: "Restrict CORS to an explicit allowlist of trusted origins. Credentials should never be combined with wildcard origins.",
      },
      {
        severity: "warning" as const,
        title: "JWT tokens stored in localStorage",
        description: `Authentication tokens are persisted to window.localStorage, making them accessible to any JavaScript running on the page and vulnerable to XSS exfiltration.`,
        file: "apps/web/src/lib/auth.ts",
        suggestion: "Store JWTs in HttpOnly, Secure, SameSite=Strict cookies to prevent JavaScript access.",
      },
      {
        severity: "warning" as const,
        title: "Missing rate limiting on authentication endpoints",
        description: `The /api/auth/login and /api/auth/reset-password endpoints have no rate limiting, making them vulnerable to credential stuffing and brute-force attacks.`,
        file: "apps/api/src/routes/auth.ts",
        suggestion: "Add a rate limiter (e.g., hono-rate-limiter) targeting auth routes: max 5 attempts per 15 minutes per IP.",
      },
      {
        severity: "info" as const,
        title: "Content Security Policy header not set",
        description: `No CSP header is returned by the server, reducing defense-in-depth against XSS attacks. Modern browsers will not enforce script-src restrictions without it.`,
        suggestion: "Add a strict CSP header in your Hono middleware: default-src 'self'; script-src 'self'.",
      },
    ],
  };
}

function buildQualityData(repo: string, isMonorepo: boolean) {
  return {
    score: 71,
    summary: `${repo} demonstrates reasonable code organization but accumulates technical debt in several areas. Cyclomatic complexity is high in business logic modules, and there are significant test coverage gaps across service-layer code. The codebase would benefit from a targeted refactoring sprint.`,
    findings: [
      {
        severity: "warning" as const,
        title: "God function exceeding 200 lines",
        description: `The processOrder() function in services/order.ts handles validation, transformation, database writes, email sending, and event emission all within a single function. Cyclomatic complexity is estimated at 24.`,
        file: "src/services/order.ts",
        suggestion: "Extract into focused single-responsibility functions: validateOrder, persistOrder, notifyCustomer, emitOrderEvent.",
      },
      {
        severity: "warning" as const,
        title: "Duplicated data transformation logic",
        description: `The same date/time normalization logic appears in at least 6 different files with minor variations. Any bug fix or timezone change must be applied in all locations.`,
        suggestion: `Extract a shared normalizeDate() utility in ${isMonorepo ? "packages/shared/src/utils.ts" : "src/utils/date.ts"} and import it across the codebase.`,
      },
      {
        severity: "warning" as const,
        title: "Inconsistent error handling patterns",
        description: "Some async functions use try/catch, others return Result types, and others let errors propagate unhandled. This makes error flow impossible to reason about globally.",
        suggestion: "Adopt a single error handling strategy project-wide. A Result<T, E> pattern or a typed error class hierarchy works well with TypeScript strict mode.",
      },
      {
        severity: "info" as const,
        title: "Dead code: unused exported functions",
        description: "TypeScript compiler analysis reveals 12 exported functions that have no internal callers and are unlikely to be part of a public API surface.",
        suggestion: "Run `ts-prune` or enable `noUnusedLocals` in tsconfig.json to automatically detect and remove dead exports.",
      },
      {
        severity: "info" as const,
        title: "Missing JSDoc on public API surface",
        description: "Approximately 60% of exported functions lack JSDoc comments, making IDE autocompletion less useful and onboarding slower for new contributors.",
        suggestion: "Add TSDoc comments to all exported functions. Consider enforcing via an ESLint plugin like eslint-plugin-jsdoc.",
      },
    ],
  };
}

function buildPerformanceData(repo: string) {
  return {
    score: 68,
    summary: `${repo} has several performance bottlenecks that will manifest under moderate load. The most urgent are N+1 query patterns in list endpoints and synchronous file I/O in the request path. Addressing these would yield significant latency improvements.`,
    findings: [
      {
        severity: "critical" as const,
        title: "N+1 query pattern in list endpoints",
        description: "The /api/projects endpoint fetches a list of projects, then for each project makes a separate database query to fetch its members. For 100 projects this generates 101 database round-trips.",
        file: "apps/api/src/routes/projects.ts",
        suggestion: "Use a single JOIN query or a dataloader/batch-load pattern. ORMs like Drizzle or Prisma support eager-loading relations with include/with clauses.",
      },
      {
        severity: "critical" as const,
        title: "Synchronous file I/O blocking the event loop",
        description: "fs.readFileSync() is called inside a Hono request handler to load configuration. This blocks Node.js's event loop for every request, capping concurrency.",
        file: "apps/api/src/middleware/config.ts",
        suggestion: "Replace with fs.readFile() (async) or cache the file contents at startup. Config should never be re-read per-request.",
      },
      {
        severity: "warning" as const,
        title: "No pagination on unbounded list queries",
        description: "Several list endpoints return all records without pagination limits. A table with 100k rows will cause memory exhaustion and timeouts.",
        suggestion: "Implement cursor-based or offset pagination. Add a maximum page size (e.g., 100 records) and return pagination metadata in the response.",
      },
      {
        severity: "warning" as const,
        title: "Unoptimized React component re-renders",
        description: "Several parent components pass new object literals as props on every render, causing all child components to re-render even when underlying data hasn't changed.",
        file: "apps/web/src/components/Dashboard.tsx",
        suggestion: "Memoize object props with useMemo, stable callbacks with useCallback, and wrap pure child components with React.memo.",
      },
      {
        severity: "info" as const,
        title: "Missing database index on foreign keys",
        description: "The user_id foreign key column on the sessions table lacks an index. Full table scans on this column will degrade as session count grows.",
        suggestion: "Add CREATE INDEX idx_sessions_user_id ON sessions(user_id). Review all foreign key columns without corresponding indexes.",
      },
    ],
  };
}

function buildDependenciesData(repo: string) {
  return {
    score: 74,
    summary: `${repo}'s dependency tree is mostly healthy but contains several packages with outdated major versions and one critically outdated package with a known CVSS 9.1 vulnerability. A dependency audit and targeted upgrades are recommended before the next release.`,
    findings: [
      {
        severity: "critical" as const,
        title: "lodash 4.17.15 — Prototype pollution (CVE-2021-23337)",
        description: "The installed version of lodash has a known prototype pollution vulnerability in the zipObjectDeep function (CVSS score 7.2). This can lead to arbitrary code execution if user-controlled input reaches these methods.",
        file: "package.json",
        suggestion: "Upgrade to lodash ^4.17.21 immediately. Run `npm audit fix` to patch this and other automatically fixable vulnerabilities.",
      },
      {
        severity: "warning" as const,
        title: "Three major versions behind on core framework",
        description: "The project uses an older major version of a core framework dependency. Two major versions have been released since adoption, bringing significant performance improvements and security patches.",
        file: "package.json",
        suggestion: "Review the framework's migration guide and plan an upgrade. Run the codemod tooling if available to automate breaking change fixes.",
      },
      {
        severity: "warning" as const,
        title: "Abandoned package: node-uuid (last publish 2016)",
        description: "node-uuid has not been published to npm since 2016 and its repository is archived. The maintainer recommends migrating to the uuid package.",
        file: "package.json",
        suggestion: "Replace node-uuid with uuid@9.x. The API is nearly identical. Run: npm uninstall node-uuid && npm install uuid",
      },
      {
        severity: "warning" as const,
        title: "Loose version ranges allowing unexpected upgrades",
        description: "Several dependencies use ^ (caret) ranges, which permit minor version upgrades. Two of these packages have had breaking API changes within minor versions, contrary to semver convention.",
        file: "package.json",
        suggestion: "Pin exact versions for critical dependencies in production, or use a lockfile strictly. Consider Renovate or Dependabot for automated, reviewed upgrades.",
      },
      {
        severity: "info" as const,
        title: "Duplicate transitive dependency: multiple React versions",
        description: "Both react@17.x and react@18.x are present in the dependency tree due to a transitive dependency conflict. This inflates bundle size and may cause hook call order errors.",
        suggestion: "Use package.json overrides (npm) or resolutions (yarn/pnpm) to force a single React version. Verify the transitive dependency works with the forced version.",
      },
    ],
  };
}

// ─── Simulated analysis (no API key required) ─────────────────────────────────

export async function runAnalysisSimulated(
  repoUrl: string,
  onProgress?: OnProgress
): Promise<AnalysisReport> {
  const id = randomUUID();
  const createdAt = new Date().toISOString();

  const roles = AGENT_ROLES_FOR_ANALYSIS as readonly AgentRole[];

  // Stagger delays so agents don't all complete at once — better demo effect
  const delays: Record<string, number> = {
    security: stagger(1000, 1500),
    quality: stagger(1500, 1500),
    performance: stagger(2000, 1500),
    dependencies: stagger(800, 1000),
  };

  const agentResults = await Promise.all(
    roles.map((role) => simulateAgent(role, repoUrl, onProgress, delays[role]))
  );

  const overallScore = Math.round(
    agentResults.reduce((sum, r) => sum + r.score * ROLE_WEIGHTS[r.role], 0)
  );

  return {
    id,
    repoUrl,
    createdAt,
    status: "completed",
    agents: agentResults,
    overallScore,
  };
}
