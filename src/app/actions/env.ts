"use server";

import { promises as fs } from "node:fs";
import path from "node:path";

const ENV_PATH = path.join(process.cwd(), ".env.local");

type EnvUpdate = {
  anthropicKey?: string;
  secUserAgent?: string;
  finnhubKey?: string;
  tavilyKey?: string;
  defaultTicker?: string;
};

async function readEnv(): Promise<Record<string, string>> {
  try {
    const raw = await fs.readFile(ENV_PATH, "utf-8");
    const out: Record<string, string> = {};
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (val.startsWith('"') && val.endsWith('"')) {
        val = val.slice(1, -1);
      }
      out[key] = val;
    }
    return out;
  } catch {
    return {};
  }
}

async function writeEnv(values: Record<string, string>): Promise<void> {
  const lines: string[] = [
    "# AI Equity Storytelling — local environment",
    "# NEVER COMMIT. Stored locally only.",
    "",
    "# --- AI (REQUIRED) ---",
    `ANTHROPIC_API_KEY=${values.ANTHROPIC_API_KEY ?? ""}`,
    `AI_LLM_MODEL=${values.AI_LLM_MODEL ?? "claude-sonnet-4-6"}`,
    "",
    "# --- SEC EDGAR (REQUIRED) ---",
    `SEC_USER_AGENT="${(values.SEC_USER_AGENT ?? "AI Equity Storytelling local-dev@example.com").replace(/"/g, "")}"`,
    "",
    "# --- Market data (optional) ---",
    `FINNHUB_API_KEY=${values.FINNHUB_API_KEY ?? ""}`,
    "",
    "# --- News / web search (optional) ---",
    `TAVILY_API_KEY=${values.TAVILY_API_KEY ?? ""}`,
    "",
    "# --- App defaults ---",
    `DEFAULT_TICKER=${values.DEFAULT_TICKER ?? "GOOG"}`,
    `NEXT_PUBLIC_APP_NAME="${(values.NEXT_PUBLIC_APP_NAME ?? "AI Equity Storytelling").replace(/"/g, "")}"`,
    `PORT=${values.PORT ?? "3000"}`,
    "",
  ];
  await fs.writeFile(ENV_PATH, lines.join("\n"), { encoding: "utf-8", mode: 0o600 });
  // The dev server reloads env when it sees the file change.
}

export async function saveEnv(update: EnvUpdate): Promise<{ ok: boolean; error?: string }> {
  try {
    const current = await readEnv();
    if (update.anthropicKey !== undefined && update.anthropicKey.length > 0) {
      current.ANTHROPIC_API_KEY = update.anthropicKey;
    }
    if (update.secUserAgent !== undefined && update.secUserAgent.length > 0) {
      current.SEC_USER_AGENT = update.secUserAgent;
    }
    if (update.finnhubKey !== undefined) {
      current.FINNHUB_API_KEY = update.finnhubKey;
    }
    if (update.tavilyKey !== undefined) {
      current.TAVILY_API_KEY = update.tavilyKey;
    }
    if (update.defaultTicker !== undefined && update.defaultTicker.length > 0) {
      current.DEFAULT_TICKER = update.defaultTicker.toUpperCase();
    }
    await writeEnv(current);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function getEnvStatus(): Promise<{
  hasAnthropic: boolean;
  hasSecUa: boolean;
  hasFinnhub: boolean;
  hasTavily: boolean;
  defaultTicker: string;
  secUserAgent: string;
}> {
  const env = await readEnv();
  return {
    hasAnthropic: Boolean(env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY.length > 0),
    hasSecUa: Boolean(env.SEC_USER_AGENT && env.SEC_USER_AGENT.length > 0),
    hasFinnhub: Boolean(env.FINNHUB_API_KEY && env.FINNHUB_API_KEY.length > 0),
    hasTavily: Boolean(env.TAVILY_API_KEY && env.TAVILY_API_KEY.length > 0),
    defaultTicker: env.DEFAULT_TICKER ?? "GOOG",
    secUserAgent:
      env.SEC_USER_AGENT ?? "AI Equity Storytelling local-dev@example.com",
  };
}
