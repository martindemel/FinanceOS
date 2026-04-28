import Anthropic from "@anthropic-ai/sdk";
import { appendJsonl } from "@/lib/cache";

let client: Anthropic | null = null;

export function anthropic(): Anthropic {
  if (!client) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key || key.trim().length === 0) {
      throw new Error("ANTHROPIC_API_KEY is not set");
    }
    client = new Anthropic({ apiKey: key });
  }
  return client;
}

export function anthropicModel(): string {
  return process.env.AI_LLM_MODEL || "claude-sonnet-4-6";
}

// Sonnet 4.6 pricing (per 1M tokens) — update when Anthropic changes pricing.
const PRICING = {
  input: 3 / 1_000_000,
  cache_write: 3.75 / 1_000_000,
  cache_read: 0.3 / 1_000_000,
  output: 15 / 1_000_000,
};

export function estimateCost(usage: {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}): number {
  return (
    (usage.input_tokens ?? 0) * PRICING.input +
    (usage.output_tokens ?? 0) * PRICING.output +
    (usage.cache_creation_input_tokens ?? 0) * PRICING.cache_write +
    (usage.cache_read_input_tokens ?? 0) * PRICING.cache_read
  );
}

export type LlmLogEntry = {
  ts: string;
  ticker: string;
  accession: string;
  step: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_creation_tokens: number;
  duration_ms: number;
  cost_estimate_usd: number;
  tools_used: boolean;
};

export async function logLlmCall(ticker: string, entry: Omit<LlmLogEntry, "ts">): Promise<void> {
  await appendJsonl(`${ticker}-llm.jsonl`, { ts: new Date().toISOString(), ...entry });
}
