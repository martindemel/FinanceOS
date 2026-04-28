// Server-side only. Loads prompt markdown files from disk so they can be used in
// /api/analyze (running the prompts) and /report (rendering them verbatim in the appendix).
import fs from "node:fs";
import path from "node:path";

const PROMPTS_DIR = path.join(process.cwd(), "src", "prompts");

function load(file: string): string {
  return fs.readFileSync(path.join(PROMPTS_DIR, file), "utf-8");
}

export type PromptId = "yoy" | "story" | "risks" | "valuation" | "quality" | "thesis";

export const PROMPTS: Record<PromptId, { label: string; file: string; body: string; tools: boolean; maxTokens: number }> = {
  yoy: { label: "YoY Drivers", file: "01_yoy_drivers.md", body: load("01_yoy_drivers.md"), tools: false, maxTokens: 4000 },
  story: { label: "The Story", file: "02_story.md", body: load("02_story.md"), tools: false, maxTokens: 8000 },
  risks: { label: "Risks & Outlook", file: "03_risks.md", body: load("03_risks.md"), tools: true, maxTokens: 4000 },
  valuation: { label: "Valuation Read", file: "04_valuation.md", body: load("04_valuation.md"), tools: false, maxTokens: 5000 },
  quality: { label: "Quality of Earnings", file: "05_quality.md", body: load("05_quality.md"), tools: false, maxTokens: 4000 },
  thesis: { label: "Investment Thesis", file: "06_thesis.md", body: load("06_thesis.md"), tools: true, maxTokens: 6000 },
};

export const PROMPT_ORDER: PromptId[] = ["yoy", "story", "risks", "valuation", "quality", "thesis"];
