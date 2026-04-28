import * as cheerio from "cheerio";
import { readText, writeText } from "./cache";

const MDNA_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// Rough token estimate (GPT-4 ~= 4 chars per token)
function charBudgetFromTokens(tokens: number): number {
  return tokens * 4;
}

export async function extractMdna(html: string, cacheKey: string): Promise<string> {
  const cached = await readText(cacheKey, MDNA_TTL_MS);
  if (cached) return cached;
  const $ = cheerio.load(html);
  // Strip scripts/styles and nav chrome
  $("script, style, noscript").remove();
  const text = $("body").text();
  const normalized = text.replace(/\s+/g, " ").trim();
  const ciText = normalized;
  // Match "Item 7." (and allow "ITEM 7") → begin. End at "Item 7A." (market risk) or "Item 8."
  const startRe = /ITEM\s*7\.?\s*(?:MANAGEMENT['’]S DISCUSSION AND ANALYSIS|MANAGEMENT)/i;
  const endRe = /ITEM\s*(7A|8)\s*\.?/i;
  const startMatch = ciText.match(startRe);
  let section = "";
  if (startMatch && startMatch.index !== undefined) {
    const startIdx = startMatch.index;
    // Look for the SECOND occurrence of Item 7 — table of contents often lists it once before actual section
    const secondRe = new RegExp(startRe.source, "gi");
    let match: RegExpExecArray | null = null;
    let last = startMatch.index;
    while ((match = secondRe.exec(ciText)) !== null) {
      last = match.index;
    }
    const sectionStart = last !== startIdx ? last : startIdx;
    const rest = ciText.slice(sectionStart);
    const endMatch = rest.match(endRe);
    if (endMatch && endMatch.index !== undefined) {
      section = rest.slice(0, endMatch.index);
    } else {
      section = rest.slice(0, charBudgetFromTokens(40000));
    }
  } else {
    // Fallback: just take first 120k chars of body text
    section = ciText.slice(0, charBudgetFromTokens(40000));
  }
  // Budget truncate
  const budget = charBudgetFromTokens(40000);
  const truncated = section.length > budget ? section.slice(0, budget) + "\n[...truncated for token budget...]" : section;
  await writeText(cacheKey, truncated);
  return truncated;
}
