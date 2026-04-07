// ─── AI Engine — Public API ───────────────────────────────────────────────────

// Analysis
export { runAnalysis, runAnalysisSimulated } from "./analyzer.js";

// Research
export { runResearch, runResearchSimulated } from "./researcher.js";

// Claude client utilities
export { getClient, MODEL, MAX_TOKENS, hasApiKey } from "./client.js";

// Prompt templates (useful for testing and customization)
export {
  SECURITY_SYSTEM_PROMPT,
  QUALITY_SYSTEM_PROMPT,
  PERFORMANCE_SYSTEM_PROMPT,
  DEPENDENCIES_SYSTEM_PROMPT,
  TECHNICAL_ANGLE_PROMPT,
  PRACTICAL_ANGLE_PROMPT,
  COMPARATIVE_ANGLE_PROMPT,
  EDGE_CASES_ANGLE_PROMPT,
  buildSynthesisPrompt,
  buildAnalysisUserMessage,
  buildResearchUserMessage,
} from "./prompts.js";
