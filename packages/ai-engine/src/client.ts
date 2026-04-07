import Anthropic from "@anthropic-ai/sdk";

// Singleton Claude API client
// Reads ANTHROPIC_API_KEY from environment automatically (SDK default)
let _client: Anthropic | null = null;

export function getClient(): Anthropic {
  if (!_client) {
    _client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return _client;
}

export const MODEL = "claude-sonnet-4-6";

export const MAX_TOKENS = 2048;

/** Returns true if an API key is configured and non-empty */
export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}
