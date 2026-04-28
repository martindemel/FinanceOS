// Server-only helpers: load cached AI outputs for the report generator.
import fs from "node:fs/promises";
import path from "node:path";
import type { Analysis } from "@/lib/analysis";
import { PROMPT_ORDER, PROMPTS, type PromptId } from "@/prompts";

const CACHE_DIR = path.join(process.cwd(), "cache");

export type CachedAnalysisStep = {
  step: PromptId;
  label: string;
  text: string;
  file: string;
  usage?: {
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_creation_tokens: number;
    cost_estimate_usd: number;
    duration_ms: number;
  };
};

export async function readAnalysisStep(
  analysis: Analysis,
  step: PromptId,
): Promise<CachedAnalysisStep | null> {
  const fname = `${analysis.meta.ticker}-${analysis.meta.cik}-${analysis.meta.accession}-analysis-${step}.md`;
  const full = path.join(CACHE_DIR, fname);
  try {
    const text = await fs.readFile(full, "utf-8");
    const usage = await readLatestUsage(analysis.meta.ticker, step);
    return {
      step,
      label: PROMPTS[step].label,
      text,
      file: fname,
      usage: usage ?? undefined,
    };
  } catch {
    return null;
  }
}

async function readLatestUsage(
  ticker: string,
  step: PromptId,
): Promise<CachedAnalysisStep["usage"] | null> {
  try {
    const raw = await fs.readFile(path.join(CACHE_DIR, `${ticker}-llm.jsonl`), "utf-8");
    const lines = raw
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l) as Record<string, unknown>;
        } catch {
          return null;
        }
      })
      .filter((v): v is Record<string, unknown> => v !== null);
    const hit = lines.reverse().find((r) => r.step === step);
    if (!hit) return null;
    return {
      input_tokens: Number(hit.input_tokens ?? 0),
      output_tokens: Number(hit.output_tokens ?? 0),
      cache_read_tokens: Number(hit.cache_read_tokens ?? 0),
      cache_creation_tokens: Number(hit.cache_creation_tokens ?? 0),
      cost_estimate_usd: Number(hit.cost_estimate_usd ?? 0),
      duration_ms: Number(hit.duration_ms ?? 0),
    };
  } catch {
    return null;
  }
}

export async function loadAllCachedSteps(analysis: Analysis): Promise<Record<PromptId, CachedAnalysisStep | null>> {
  const out = {} as Record<PromptId, CachedAnalysisStep | null>;
  await Promise.all(
    PROMPT_ORDER.map(async (step) => {
      out[step] = await readAnalysisStep(analysis, step);
    }),
  );
  return out;
}
