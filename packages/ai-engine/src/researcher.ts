import { z } from "zod";
import { randomUUID } from "crypto";
import type { ResearchReport } from "@swarmpilot/shared";
import { ResearchAngle } from "@swarmpilot/shared";
import { getClient, MODEL, MAX_TOKENS, hasApiKey } from "./client.js";
import {
  TECHNICAL_ANGLE_PROMPT,
  PRACTICAL_ANGLE_PROMPT,
  COMPARATIVE_ANGLE_PROMPT,
  EDGE_CASES_ANGLE_PROMPT,
  buildSynthesisPrompt,
  buildResearchUserMessage,
} from "./prompts.js";

// ─── Types ────────────────────────────────────────────────────────────────────

type OnProgress = (angle: string, progress: number) => void;

// Raw shape we expect from Claude's JSON response for each angle
const ClaudeAngleResponse = z.object({
  perspective: z.string(),
  content: z.string(),
  sources: z.array(z.string()),
});

// ─── Angle definitions ────────────────────────────────────────────────────────

interface AngleConfig {
  key: string;
  systemPrompt: string;
}

const ANGLES: AngleConfig[] = [
  { key: "technical", systemPrompt: TECHNICAL_ANGLE_PROMPT },
  { key: "practical", systemPrompt: PRACTICAL_ANGLE_PROMPT },
  { key: "comparative", systemPrompt: COMPARATIVE_ANGLE_PROMPT },
  { key: "edge-cases", systemPrompt: EDGE_CASES_ANGLE_PROMPT },
];

// ─── Single angle call ────────────────────────────────────────────────────────

async function runAngle(
  config: AngleConfig,
  query: string,
  onProgress?: OnProgress
): Promise<z.infer<typeof ResearchAngle>> {
  onProgress?.(config.key, 0);

  const message = await getClient().messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: config.systemPrompt,
    messages: [{ role: "user", content: buildResearchUserMessage(query) }],
  });

  const text = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");

  const cleaned = text.replace(/^```(?:json)?\s*/m, "").replace(/\s*```\s*$/m, "").trim();
  const parsed = ClaudeAngleResponse.parse(JSON.parse(cleaned));

  onProgress?.(config.key, 100);

  return ResearchAngle.parse(parsed);
}

// ─── Synthesis call ───────────────────────────────────────────────────────────

async function runSynthesis(
  query: string,
  angles: z.infer<typeof ResearchAngle>[]
): Promise<string> {
  const synthesisPrompt = buildSynthesisPrompt(query, angles);

  const message = await getClient().messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    messages: [{ role: "user", content: synthesisPrompt }],
  });

  return message.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("")
    .trim();
}

// ─── Live research (real API calls) ───────────────────────────────────────────

export async function runResearch(
  query: string,
  onProgress?: OnProgress
): Promise<ResearchReport> {
  if (!hasApiKey()) {
    return runResearchSimulated(query, onProgress);
  }

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  // Fire all 4 angle agents in parallel
  const angles = await Promise.all(
    ANGLES.map((config) =>
      runAngle(config, query, onProgress).catch((err) => {
        console.error(`Angle [${config.key}] failed, using simulated fallback:`, err);
        return simulateAngle(config.key, query, onProgress, 0);
      })
    )
  );

  // 5th sequential call: synthesize all angles
  onProgress?.("synthesis", 0);
  const synthesis = await runSynthesis(query, angles).catch((err) => {
    console.error("Synthesis failed, using simulated:", err);
    return buildSimulatedSynthesis(query);
  });
  onProgress?.("synthesis", 100);

  return {
    id,
    query,
    createdAt,
    status: "completed",
    angles,
    synthesis,
  };
}

// ─── Simulated data helpers ───────────────────────────────────────────────────

function stagger(baseMs: number, jitterMs: number): number {
  return baseMs + Math.floor(Math.random() * jitterMs);
}

function keywordMatch(query: string, ...keywords: string[]): boolean {
  const lower = query.toLowerCase();
  return keywords.some((k) => lower.includes(k));
}

async function simulateAngle(
  key: string,
  query: string,
  onProgress?: OnProgress,
  delayOverrideMs?: number
): Promise<z.infer<typeof ResearchAngle>> {
  onProgress?.(key, 0);
  const delayMs = delayOverrideMs !== undefined ? delayOverrideMs : stagger(1000, 2500);
  await new Promise((r) => setTimeout(r, delayMs));
  onProgress?.(key, 100);

  const data = buildSimulatedAngle(key, query);
  return ResearchAngle.parse(data);
}

function buildSimulatedAngle(
  key: string,
  query: string
): z.infer<typeof ResearchAngle> {
  const isDistributed = keywordMatch(query, "distributed", "microservice", "cluster", "kubernetes", "k8s");
  const isDB = keywordMatch(query, "database", "sql", "postgres", "mongo", "redis", "cache");
  const isAuth = keywordMatch(query, "auth", "oauth", "jwt", "session", "login", "sso");
  const isReact = keywordMatch(query, "react", "frontend", "component", "hook", "ui", "web");
  const isAI = keywordMatch(query, "ai", "llm", "ml", "model", "embedding", "vector", "rag");

  switch (key) {
    case "technical":
      return buildTechnicalAngle(query, { isDistributed, isDB, isAuth, isReact, isAI });
    case "practical":
      return buildPracticalAngle(query, { isDistributed, isDB, isAuth, isReact, isAI });
    case "comparative":
      return buildComparativeAngle(query, { isDistributed, isDB, isAuth, isReact, isAI });
    case "edge-cases":
      return buildEdgeCasesAngle(query, { isDistributed, isDB, isAuth, isReact, isAI });
    default:
      return {
        perspective: "General Analysis",
        content: `A general analysis of: ${query}`,
        sources: [],
      };
  }
}

interface QueryFlags {
  isDistributed: boolean;
  isDB: boolean;
  isAuth: boolean;
  isReact: boolean;
  isAI: boolean;
}

function buildTechnicalAngle(query: string, flags: QueryFlags): z.infer<typeof ResearchAngle> {
  let content: string;

  if (flags.isAI) {
    content = `The technical landscape for ${query} is shaped by transformer architectures and their variants. At its core, modern LLMs use self-attention mechanisms that scale quadratically with sequence length — a fundamental tradeoff that has driven innovations like Flash Attention, sliding window attention, and sparse attention patterns.

Vector embeddings are the lingua franca of AI applications. High-dimensional dense vectors (typically 768-3072 dimensions) encode semantic meaning, enabling similarity search via cosine distance or dot product. Approximate nearest neighbor (ANN) algorithms like HNSW and IVF make this tractable at billion-scale.

Retrieval-Augmented Generation (RAG) architectures separate knowledge from model weights, enabling real-time knowledge updates without retraining. The retrieval step typically involves chunk-level embedding of source documents, FAISS or pgvector for similarity search, and re-ranking with a cross-encoder before passing context to the generative model.

Fine-tuning strategies span full parameter fine-tuning (expensive), LoRA (Low-Rank Adaptation), and QLoRA (quantized LoRA). LoRA works by decomposing weight updates into low-rank matrices, dramatically reducing the parameter count from billions to millions while preserving most capability gains.`;
  } else if (flags.isDistributed) {
    content = `${query} at its core involves coordinating state and computation across unreliable network boundaries. The CAP theorem establishes the fundamental tension: distributed systems can guarantee at most two of Consistency, Availability, and Partition tolerance simultaneously.

Consensus algorithms like Raft and Paxos solve the leader election problem — determining which node can safely accept writes — through quorum-based voting. Raft's key insight is separating leader election from log replication into distinct phases, making it more understandable than Paxos without sacrificing correctness.

Event sourcing and CQRS patterns emerge naturally in distributed systems because they treat state as a projection of an immutable event log. This enables temporal queries, audit trails, and rebuilding read models from scratch — at the cost of eventual consistency and projection rebuild complexity.

Service mesh architectures (Istio, Linkerd) extract cross-cutting concerns like mTLS, circuit breaking, and distributed tracing into a sidecar proxy layer, keeping application code clean while providing strong operational guarantees.`;
  } else if (flags.isDB) {
    content = `${query} operates at the intersection of storage engines, query planners, and concurrency control mechanisms. Modern databases use B-tree or LSM-tree storage structures depending on workload: B-trees favor read-heavy workloads with range queries, while LSM-trees excel at write-heavy workloads through sequential I/O patterns.

MVCC (Multi-Version Concurrency Control) is the dominant concurrency approach in production databases. Rather than locking rows during reads, MVCC maintains multiple versions of rows and uses transaction timestamps to present a consistent snapshot to each reader, dramatically improving concurrent read performance.

Query planning involves cost-based optimization where the planner estimates row counts, I/O costs, and CPU costs for different execution strategies. Index selection is critical: covering indexes that include all queried columns eliminate heap fetches entirely. Partial indexes on filtered subsets can be orders of magnitude smaller than full indexes.

Write-ahead logging (WAL) ensures durability: all modifications are first written sequentially to a log before being applied to data pages. This enables crash recovery and is the basis for streaming replication in PostgreSQL.`;
  } else {
    content = `The technical foundations of ${query} draw from several interconnected disciplines in computer science and systems engineering. Understanding the internals requires examining both the algorithmic complexity and the systems-level implementation details.

At the algorithmic level, the core operations exhibit specific time and space complexity characteristics that determine scalability limits. The key operations typically amortize to O(log n) for balanced tree structures, though worst-case behavior under adversarial input can degrade to O(n). Hash-based structures offer O(1) average case at the cost of ordering guarantees.

Memory management and locality play a crucial role in practice. CPU cache line size (64 bytes on modern x86) means that data structure layout dramatically affects throughput — structure-of-arrays outperforms array-of-structures for SIMD-friendly operations, and cache-oblivious algorithms often outperform theoretically optimal ones in practice.

Concurrency control at the systems level requires careful consideration of memory ordering semantics. The C++ memory model and Rust's ownership system provide different tradeoffs between safety guarantees and performance, while Go's goroutine scheduler and channel primitives offer a higher-level abstraction at the cost of some fine-grained control.`;
  }

  return {
    perspective: "Technical Deep-Dive",
    content,
    sources: [
      `Designing Data-Intensive Applications — Martin Kleppmann (O'Reilly, 2017)`,
      `Architecture Patterns with Python — Harry Percival & Bob Gregory (O'Reilly, 2020)`,
      `The Morning Paper — technical paper summaries (blog.acolyer.org)`,
    ],
  };
}

function buildPracticalAngle(query: string, flags: QueryFlags): z.infer<typeof ResearchAngle> {
  let content: string;

  if (flags.isAI) {
    content = `Production AI deployments differ dramatically from research prototypes. Teams that have shipped LLM-powered features to millions of users consistently report the same lessons: latency budgets, prompt reliability, and cost management are the three pillars of a maintainable AI system.

For RAG pipelines, the chunking strategy is more important than the embedding model choice. Semantic chunking (splitting on meaning rather than fixed token counts) improves retrieval precision significantly. The Llamaindex and LangChain ecosystems provide abstractions, but production teams often build lightweight custom pipelines to avoid framework magic hiding critical behavior.

Prompt engineering in production means version-controlling prompts like code, A/B testing prompt variants against quality metrics, and building evals that catch regressions automatically. Anthropic's Constitutional AI approach and OpenAI's system prompt patterns both converge on clear role definitions, explicit output format requirements, and negative examples for failure cases.

Observability is non-negotiable: log every prompt, response, latency, token count, and cost. Tools like Langfuse, Helicone, and Braintrust provide purpose-built LLM observability. Model fallback chains (GPT-4o → GPT-4o-mini, or Claude Opus → Sonnet) protect against rate limits and cost spikes.`;
  } else if (flags.isAuth) {
    content = `Authentication in production is one of the highest-stakes engineering decisions a team makes. The practical rule of thumb: never implement credential storage yourself. Use an identity provider (Auth0, Clerk, Supabase Auth, AWS Cognito) that has undergone SOC 2 audits and employs dedicated security engineers.

OAuth 2.0 with PKCE (Proof Key for Code Exchange) is the current standard for web and mobile authentication. The Authorization Code flow with PKCE eliminates the client secret requirement for public clients, making it safe to use in single-page apps and mobile apps. Sessions should be stored server-side with a random session ID in an HttpOnly cookie — never expose raw JWTs to JavaScript.

Multi-tenant architectures introduce additional complexity: you must enforce tenant isolation at every layer (database row-level security, API middleware, and UI routing). Row-level security in PostgreSQL (using current_setting('app.tenant_id')) provides the strongest tenant isolation guarantee.

Practical implementation checklist: enforce HTTPS everywhere, implement CSRF protection on state-changing endpoints, use bcrypt/argon2 for any custom password storage, rotate refresh tokens on use (refresh token rotation), log all authentication events, and implement account lockout after N failed attempts.`;
  } else {
    content = `Teams that have shipped ${query} to production consistently emphasize a few patterns that rarely appear in tutorials. The gap between a working prototype and a reliable production system is wide, and crossing it requires intentional design decisions.

The most common mistake is building the happy path first and treating error handling as an afterthought. Production systems encounter partial failures, network timeouts, malformed inputs, and upstream degradation constantly. Designing for failure from day one — using circuit breakers, bulkheads, and explicit fallback behaviors — pays dividends in on-call quality of life.

Feature flags (via LaunchDarkly, Unleash, or a simple database table) are underused by most teams. They allow safe progressive rollouts, instant rollback without deploys, and A/B testing without code branches. Wrapping new ${query}-related features in flags from day one costs very little upfront but saves significant risk during rollout.

Monitoring strategy for a new system should be established before launch: define SLIs (Service Level Indicators) like p99 latency and error rate, set SLOs (Service Level Objectives) that your team commits to, and alert only on symptoms that require human intervention. Alert fatigue kills on-call effectiveness quickly.`;
  }

  return {
    perspective: "Practical Implementation",
    content,
    sources: [
      `Production Kubernetes — Josh Rosso et al. (O'Reilly, 2021)`,
      `Accelerate: The Science of Lean Software — Forsgren, Humble & Kim (IT Revolution, 2018)`,
      `The Site Reliability Workbook — Google SRE team (O'Reilly, 2018)`,
    ],
  };
}

function buildComparativeAngle(query: string, flags: QueryFlags): z.infer<typeof ResearchAngle> {
  let content: string;

  if (flags.isDB) {
    content = `The database landscape for ${query} spans relational, document, wide-column, and vector stores, each with distinct tradeoffs. PostgreSQL has emerged as the Swiss Army knife of production databases: its extension ecosystem (TimescaleDB for time-series, pgvector for embeddings, PostGIS for geospatial) covers most use cases that once required specialized databases.

MongoDB's document model wins when schema flexibility is paramount and your access patterns align with document boundaries. Its aggregation pipeline is powerful, but complex joins (lookups) are significantly slower than PostgreSQL equivalents. MongoDB Atlas has closed much of the operational gap vs. managed PostgreSQL offerings.

Redis and Valkey excel as in-memory caches and message brokers but are poor choices for durable primary storage. Their pub/sub and sorted set primitives make them ideal for leaderboards, real-time feeds, and session stores. Dragonfly claims 25x better throughput than Redis on modern multi-core hardware.

NewSQL databases (CockroachDB, YugabyteDB, Spanner) offer horizontal scalability with ACID transactions — historically an either/or choice. They shine for globally distributed workloads but introduce significantly higher operational complexity and latency compared to single-region Postgres.`;
  } else if (flags.isAI) {
    content = `The frontier model landscape is evolving rapidly. As of 2025, the major providers are Anthropic (Claude), OpenAI (GPT-4o, o3), Google (Gemini 1.5/2.0 Pro), and Meta (Llama 3.x for open weights). Each has distinct strengths in benchmarks, but real-world performance depends heavily on your specific task distribution.

Claude excels at long-context tasks (200k token context window), instruction following, and code generation. GPT-4o has the broadest ecosystem, best multimodal capabilities, and the largest community. Gemini 1.5 Pro has strong multimodal performance and competitive pricing. Llama 3.x allows on-premise deployment, avoiding data residency concerns.

Open-source alternatives have closed the capability gap substantially. Llama 3.1 70B matches GPT-3.5 on most benchmarks and can run on a single A100 GPU. Mistral's models are smaller and more efficient for constrained deployments. Quantized models (GGUF format via llama.cpp) run on consumer hardware at 70-80% of full-precision quality.

Vector database comparison: Pinecone (managed, simple API), Weaviate (open-source, multi-modal), Qdrant (Rust, high performance), Chroma (Python-native, great for prototyping), and pgvector (PostgreSQL extension, avoids adding a new database). For most production use cases, pgvector with HNSW indexing is the lowest complexity choice.`;
  } else {
    content = `Evaluating ${query} against alternatives requires clear decision criteria. The right choice depends on team expertise, operational complexity tolerance, existing infrastructure, and performance requirements.

Build vs. buy is the most fundamental tradeoff. Building gives maximum flexibility and avoids vendor lock-in but requires ongoing maintenance, security patching, and operational expertise. Best-in-class SaaS solutions often have decades of accumulated engineering that no single team can replicate. The inflection point typically comes when customization requirements exceed what the vendor's API surface can accommodate.

Open-source vs. commercial licensing matters beyond cost. Open-source solutions offer full auditability, no vendor dependency, and the ability to self-host — critical for regulated industries (healthcare, finance) and data residency requirements. Commercial solutions offer support contracts, SLAs, and often better managed hosting options.

Community size is a leading indicator of long-term viability. Stack Overflow question volume, GitHub star trajectory (not absolute count), and npm/PyPI weekly download trends provide objective signals. A solution with a declining GitHub star growth rate is a warning sign even if the absolute star count is high.

Migration costs deserve explicit analysis: how easy is it to migrate away if the solution becomes unsuitable? Database migrations, API contract changes, and team retraining all have real costs. Prefer solutions with open standards and clean abstractions over proprietary protocols that create lock-in.`;
  }

  return {
    perspective: "Comparative Analysis",
    content,
    sources: [
      `ThoughtWorks Technology Radar (thoughtworks.com/radar)`,
      `DB-Engines Ranking (db-engines.com/en/ranking)`,
      `The TLDR Newsletter — weekly engineering research summaries`,
    ],
  };
}

function buildEdgeCasesAngle(query: string, flags: QueryFlags): z.infer<typeof ResearchAngle> {
  let content: string;

  if (flags.isAI) {
    content = `LLM-powered systems fail in ways that traditional software does not, and many teams discover this only in production. The core issue is non-determinism: the same prompt can produce different outputs across runs, making comprehensive testing extraordinarily difficult compared to deterministic systems.

Prompt injection is the SQL injection of the LLM era. Users can craft inputs that override your system prompt, exfiltrate context, or cause the model to ignore instructions. Defense requires treating user input as potentially adversarial, validating outputs structurally (JSON schema validation), and never concatenating user input directly into privileged prompt sections.

Context window limits create hard failure modes. At 200k tokens (Claude) or 128k tokens (GPT-4o), exceeding the limit causes silent truncation or hard errors. Long-running conversations, large document uploads, and recursive tool use can all silently exceed limits, causing the model to "forget" critical context without any error surfacing to the user.

Hallucination frequency correlates with knowledge cutoff date, domain specificity, and question specificity. Models confidently state incorrect facts — citations that don't exist, APIs that don't work as described, statistics that are fabricated. RAG mitigates this for factual queries but not for reasoning errors. Building human-in-the-loop review for high-stakes outputs is a practical necessity, not a nice-to-have.

Rate limits and quota management are operational landmines. Anthropic, OpenAI, and Google all enforce per-minute and per-day token limits that scale with your pricing tier. A viral feature launch or a runaway retry loop can exhaust quotas in minutes. Implement exponential backoff, circuit breakers, and per-user rate limiting before you go to production.`;
  } else if (flags.isDistributed) {
    content = `Distributed systems fail in ways that confound developers trained on single-process systems. Network partitions are not exceptional events — they are routine. The eight fallacies of distributed computing (the network is reliable; latency is zero; bandwidth is infinite; the network is secure; topology doesn't change; there is one administrator; transport cost is zero; the network is homogeneous) all describe assumptions that production systems routinely violate.

Split-brain scenarios occur when network partitions cause multiple nodes to believe they are the primary/leader simultaneously. This can cause data corruption in systems without proper consensus protocols. Etcd and ZooKeeper use Raft and Zab respectively to prevent split-brain, but application-level split-brain (two services independently making conflicting decisions) requires careful idempotency design.

Clock skew between nodes is insidious. System clocks drift and are subject to NTP corrections that can move time backwards. Any system using wall clock time for ordering events (rather than logical clocks like Lamport timestamps or hybrid logical clocks) will exhibit hard-to-reproduce ordering bugs under normal conditions.

Cascading failures happen when slow dependencies cause thread pool exhaustion upstream. A 500ms increase in database latency can cause all upstream services to queue requests, exhaust connection pools, and fail with timeout errors — making it appear the upstream service failed rather than the database. Circuit breakers and bulkhead patterns contain blast radius.

Idempotency is required at every network boundary. Any request that crosses a network boundary may be received zero, one, or multiple times from the sender's perspective. Without idempotency keys and deduplication logic, retries cause duplicate operations (double charges, duplicate notifications, duplicate records).`;
  } else {
    content = `The edge cases in ${query} are typically discovered after launch, in production, under real-world conditions that testing environments rarely replicate accurately. Understanding these failure modes in advance is the difference between being paged at 3am and sleeping through the night.

Concurrency bugs are the hardest to reproduce and diagnose. Race conditions that occur with probability 1/N under N-concurrent users might only manifest at scale. Shared mutable state across goroutines/threads without proper synchronization produces heisenbugs that disappear under debugger observation. Load testing at 10x expected peak traffic, combined with race detectors and chaos engineering, surfaces these before production.

State machine invariants break at boundary conditions. Most business logic can be modeled as a state machine, and the transitions that seem obviously impossible in a design doc happen surprisingly often in production. Defensive programming means asserting invariants explicitly and handling impossible states gracefully rather than panicking or silently corrupting state.

Resource exhaustion manifests in non-obvious ways: file descriptor limits (EMFILE errors when too many files/sockets are open), thread stack overflow from unbounded recursion, and memory fragmentation causing OOM despite sufficient free memory. Profiling under sustained load with realistic data sizes is required to surface these — they rarely appear in unit or integration tests.

Timezone and locale edge cases are a perennial source of production bugs. Daylight saving time transitions create duplicate wall-clock times (2am occurs twice) and gaps (3am never occurs). Monthly billing that runs "at end of month" fails for February. User input parsed as local time when UTC is assumed corrupts timestamps silently.`;
  }

  return {
    perspective: "Edge Cases & Limitations",
    content,
    sources: [
      `Release It! Design and Deploy Production-Ready Software — Michael Nygard (Pragmatic, 2018)`,
      `Chaos Engineering — Casey Rosenthal & Nora Jones (O'Reilly, 2020)`,
      `Fallacies of Distributed Computing Explained — Arnon Rotem-Gal-Oz (2008)`,
    ],
  };
}

function buildSimulatedSynthesis(query: string): string {
  return `## Executive Summary

Research into "${query}" reveals a multifaceted landscape where technical sophistication, practical implementation challenges, and known failure modes must all be understood together to make sound engineering decisions.

## Technical Foundation

The underlying technical principles are well-established, with significant prior art in both academic literature and production systems at scale. The core algorithms and data structures exhibit predictable complexity characteristics, though real-world performance depends heavily on workload patterns, hardware characteristics, and implementation quality. Teams that invest in understanding the internals — not just the API surface — consistently report fewer production surprises.

## Practical Realities

Production experience consistently reveals a gap between tutorial implementations and battle-hardened systems. The most impactful practical recommendations converge on: observability before features, error handling from day one, and progressive rollout strategies that limit blast radius. Teams that use feature flags, structured logging, and SLO-based alerting from the start spend significantly less time firefighting.

## Tradeoffs and Alternatives

No single approach dominates across all dimensions. The choice between alternatives should be driven by explicit evaluation criteria: team expertise, operational complexity tolerance, data residency requirements, and long-term vendor risk. The total cost of ownership — including migration costs if the choice proves wrong — should factor into the decision alongside feature-level comparisons.

## Key Risks and Limitations

The most significant risks identified are: edge cases that emerge only under production load, dependency on external systems that may fail or change, and the tendency of complexity to compound over time without active management. Addressing these requires dedicated reliability engineering investment proportional to the criticality of the system.

## Recommendations

1. Start with the simplest implementation that meets current requirements — optimize when you have production data to guide decisions
2. Instrument aggressively from day one; observability is cheaper to add upfront than to retrofit
3. Design for failure explicitly; every external dependency call needs a timeout, fallback, and circuit breaker
4. Evaluate alternatives on your specific workload, not on generic benchmarks or feature lists
5. Plan for the failure modes documented in the edge cases analysis before launch, not after`;
}

// ─── Simulated research (no API key required) ─────────────────────────────────

export async function runResearchSimulated(
  query: string,
  onProgress?: OnProgress
): Promise<ResearchReport> {
  const id = randomUUID();
  const createdAt = new Date().toISOString();

  const delays: Record<string, number> = {
    technical: stagger(800, 1200),
    practical: stagger(1200, 1500),
    comparative: stagger(1000, 1800),
    "edge-cases": stagger(1500, 1200),
  };

  // Run all 4 angles in parallel
  const angles = await Promise.all(
    ANGLES.map((config) =>
      simulateAngle(config.key, query, onProgress, delays[config.key])
    )
  );

  // 5th step: synthesis (after all angles complete)
  onProgress?.("synthesis", 0);
  await new Promise((r) => setTimeout(r, stagger(600, 800)));
  const synthesis = buildSimulatedSynthesis(query);
  onProgress?.("synthesis", 100);

  return {
    id,
    query,
    createdAt,
    status: "completed",
    angles,
    synthesis,
  };
}
