import type { Analysis } from "@/lib/analysis";

// Build the big, cache-friendly static context block that's attached with cache_control.
// It contains everything that doesn't change within a given analysis run.
export function buildStaticContext(analysis: Analysis): string {
  return [
    `# ${analysis.meta.entityName} (${analysis.meta.ticker}) — FY${analysis.meta.fiscalYear} 10-K`,
    `Accession: ${analysis.meta.accession}. Filed: ${analysis.meta.filingDate}. Period ending: ${analysis.meta.periodEnd}.`,
    ``,
    `## Financial model`,
    "```json",
    JSON.stringify(
      {
        periods: analysis.model.periods,
        incomeStatement: analysis.model.incomeStatement,
        balanceSheet: analysis.model.balanceSheet,
        cashFlow: analysis.model.cashFlow,
      },
      null,
      2,
    ),
    "```",
    ``,
    `## Ratios`,
    "```json",
    JSON.stringify({ series: analysis.ratios.series, summary: analysis.ratios.summary }, null, 2),
    "```",
    ``,
    `## Valuation`,
    "```json",
    JSON.stringify(analysis.valuation, null, 2),
    "```",
    ``,
    `## Quality Flags`,
    "```json",
    JSON.stringify(analysis.quality, null, 2),
    "```",
    ``,
    `## Capital Allocation`,
    "```json",
    JSON.stringify(analysis.capital, null, 2),
    "```",
    ``,
    `## Market Quote`,
    "```json",
    JSON.stringify(analysis.quote, null, 2),
    "```",
    ``,
    `## Company Profile`,
    "```json",
    JSON.stringify(analysis.profile, null, 2),
    "```",
    ``,
    `## MD&A (truncated)`,
    analysis.mdnaPreview,
  ].join("\n");
}

export function buildNewsContext(analysis: Analysis, top = 15): string {
  const items = analysis.news.slice(0, top);
  if (items.length === 0) return "No recent news available.";
  return items
    .map(
      (n, i) =>
        `${i + 1}. **${n.headline}** — ${n.source} (${n.datetime.slice(0, 10)})\n   ${n.summary ?? ""}\n   ${n.url}`,
    )
    .join("\n\n");
}
