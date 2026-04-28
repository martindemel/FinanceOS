"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import type { Analysis } from "@/lib/analysis";
import type { CachedAnalysisStep } from "@/lib/report/data";
import type { PromptId } from "@/prompts";
import { RevenueTrend } from "@/components/charts/revenue-trend";
import { MarginSmallMultiples } from "@/components/charts/margin-small-multiples";
import { FcfBridge } from "@/components/charts/fcf-bridge";
import { MultiplesBand } from "@/components/charts/multiples-band";
import { QualityFlagsGrid } from "@/components/charts/quality-flags";
import { OperatingWaterfall } from "@/components/charts/operating-waterfall";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { values as lineValues } from "@/lib/xbrl";
import { computeFcf } from "@/lib/finance/fcf";

type Props = {
  analysis: Analysis;
  steps: Record<PromptId, CachedAnalysisStep | null>;
  prompts: Record<
    PromptId,
    { label: string; file: string; body: string; tools: boolean; maxTokens: number }
  >;
};

type RowKind = "money" | "per-share" | "shares";

function rowKind(label: string): RowKind {
  if (label.startsWith("EPS")) return "per-share";
  if (label.includes("Shares")) return "shares";
  return "money";
}

function formatReportCell(v: number | null, kind: RowKind): string {
  if (v === null) return "—";
  if (kind === "per-share") return `$${v.toFixed(2)}`;
  if (kind === "shares") {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(0)}M`;
    return formatNumber(v, 0);
  }
  return formatMoney(v, "billions");
}

function extractTldrBullets(storyText: string | undefined): string[] {
  if (!storyText) return [];
  const m = storyText.match(/TLDR[\s\S]*?\n([\s\S]*?)(?=\n(?:##|BULF|\*\*BULF))/i);
  if (!m) return [];
  return m[1]
    .split("\n")
    .map((l) => l.replace(/^[-*]\s+/, "").trim())
    .filter(Boolean)
    .slice(0, 5);
}

function extractBulf(storyText: string | undefined): string {
  if (!storyText) return "";
  const m = storyText.match(/BULF[\s\S]*?\n([\s\S]*?)(?=\n(?:##|###|The Arc|Revenue|Margins))/i);
  return m ? m[1].trim() : "";
}

function extractVerdict(thesisText: string | undefined): {
  verdict: string;
  conviction: string;
} {
  if (!thesisText) return { verdict: "", conviction: "" };
  const vm = thesisText.match(/Verdict[\s\S]*?\n\s*\*?\*?(BUY|HOLD|SELL)\*?\*?/i);
  const cm = thesisText.match(
    /Conviction[\s\S]*?\n\s*\*?\*?(LOW|MEDIUM|HIGH|Low|Medium|High)\*?\*?/i,
  );
  return {
    verdict: vm ? vm[1].toUpperCase() : "",
    conviction: cm ? cm[1] : "",
  };
}

function verdictColor(v: string): string {
  if (v === "BUY") return "#10B981";
  if (v === "SELL") return "#EF4444";
  if (v === "HOLD") return "#F59E0B";
  return "#6B7280";
}

// Pulls the Rationale paragraph out of the thesis markdown so it can render on
// page 1 under the verdict chip. Returns the rationale text and the thesis with
// that block removed (to avoid duplicating it on page 4).
function splitThesisRationale(thesisText: string | undefined): {
  rationale: string;
  rest: string;
} {
  if (!thesisText) return { rationale: "", rest: thesisText ?? "" };
  const re =
    /(^|\n)[ \t]*[#*]*[ \t]*Rationale[ \t]*[#*]*[ \t]*\n+([\s\S]*?)(?=\n[ \t]*(?:---|##|\*\*|12-Month|What Would|Sources))/i;
  const m = thesisText.match(re);
  if (!m) return { rationale: "", rest: thesisText };
  const rationale = m[2].trim();
  const rest = thesisText.replace(m[0], m[1] || "");
  return { rationale, rest };
}

export function ReportDocument({ analysis, steps, prompts }: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 900);
    return () => clearTimeout(t);
  }, []);

  const rev = lineValues(analysis.model.incomeStatement, "Revenue") ?? [];
  const op = lineValues(analysis.model.incomeStatement, "Operating Income") ?? [];
  const ni = lineValues(analysis.model.incomeStatement, "Net Income") ?? [];
  const fcf = computeFcf(analysis.model).fcf;

  // Only the Story TLDR/BULF + Thesis render in the PDF. Risks / Valuation / Quality
  // narratives run 2-4 pages each on the dashboard; inlining them balloons the export.
  const story = steps.story?.text;
  const thesis = steps.thesis?.text;

  const tldrBullets = extractTldrBullets(story);
  const bulf = extractBulf(story);
  const { verdict, conviction } = extractVerdict(thesis);
  const { rationale, rest: thesisRest } = splitThesisRationale(thesis);

  const latestIdx = analysis.model.periods.length - 1;
  const last5 = analysis.model.periods.slice(-5);

  return (
    <div
      data-report-ready={ready ? "true" : "false"}
      className="mx-auto text-[#1A1A1A]"
      style={{ width: "182mm" }}
    >
      {/* PAGE 1 — Cover + Verdict + TLDR/BULF (if present) + Headline KPIs + 10y trend */}
      <section className="page">
        <div
          className="report-accent flex flex-col justify-between rounded-2xl p-5"
          style={{ minHeight: "48mm" }}
        >
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-widest text-white/80">
              AI-Powered Equity Decision Report
            </p>
            <h1
              className="mt-1 text-white"
              style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}
            >
              {analysis.meta.entityName}
              <br />
              <span style={{ fontSize: 16, fontWeight: 500, color: "rgba(255,255,255,0.9)" }}>
                FY{analysis.meta.fiscalYear} 10-K Report
              </span>
            </h1>
            <p className="mt-1.5 text-[10px] text-white/85">
              {analysis.meta.ticker} · Filed {analysis.meta.filingDate} · Accession{" "}
              {analysis.meta.accession}
            </p>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <div>
              <p className="text-[8.5px] uppercase tracking-wider text-white/70">Generated</p>
              <p className="tabular-nums text-[10px] text-white">
                {new Date(analysis.meta.generatedAt).toLocaleString()}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[8.5px] uppercase tracking-wider text-white/70">Model</p>
              <p className="tabular-nums text-[10px] text-white">
                Claude Sonnet 4.6 (Anthropic)
              </p>
            </div>
          </div>
        </div>

        {verdict && (
          <div className="mt-3 rounded-xl border border-[#E5E7EB] bg-[#F8F7F5] p-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-12 w-20 items-center justify-center rounded-lg font-bold text-white"
                style={{
                  backgroundColor: verdictColor(verdict),
                  fontSize: 16,
                  letterSpacing: "0.04em",
                }}
              >
                {verdict}
              </div>
              <div className="flex-1">
                <p className="report-kicker">Verdict · Investment thesis</p>
                <p className="mt-0.5 text-[11px]">
                  <span className="font-semibold">Conviction:</span> {conviction || "—"}
                  <span className="text-[#6B7280]">
                    {" "}
                    · 12-month scenario band and sources on page 4.
                  </span>
                </p>
              </div>
            </div>
            {rationale && (
              <p className="mt-2.5 text-[10px] leading-[1.5] text-[#1A1A1A]">{rationale}</p>
            )}
          </div>
        )}

        {tldrBullets.length > 0 && (
          <div className="mt-3">
            <p className="report-kicker">TLDR — Too Long; Didn&rsquo;t Read</p>
            <ul className="mt-1.5 space-y-1 text-[10.5px] leading-snug">
              {tldrBullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {bulf && (
          <div className="mt-3 rounded-xl border border-[#E5E7EB] bg-[#F8F7F5] p-3">
            <p className="report-kicker">BULF — Bottom Line Up Front</p>
            <p className="mt-1 text-[10.5px] leading-relaxed">{bulf}</p>
          </div>
        )}

        <div className="mt-3 grid grid-cols-4 gap-2.5">
          {[
            { label: "Revenue", value: rev[latestIdx] },
            { label: "Operating income", value: op[latestIdx] },
            { label: "Net income", value: ni[latestIdx] },
            { label: "Free cash flow", value: fcf[latestIdx] },
          ].map((m) => (
            <div key={m.label} className="rounded-md border border-[#E5E7EB] p-2">
              <p className="text-[8.5px] uppercase tracking-wider text-[#6B7280]">{m.label}</p>
              <p className="tabular-nums mt-0.5 text-[15px] font-semibold">
                {formatMoney(m.value ?? null, "billions")}
              </p>
            </div>
          ))}
        </div>

        <div
          className="mt-3 flex min-h-0 flex-1 flex-col rounded-xl border border-[#E5E7EB] p-2"
          style={{ minHeight: "80mm" }}
        >
          <p className="report-kicker">Revenue · Op income · Net income · FCF (10y)</p>
          <div className="mt-1 min-h-0 flex-1">
            <RevenueTrend analysis={analysis} id="report-chart-revenue" />
          </div>
        </div>
      </section>

      {/* PAGE 2 — The Numbers (income statement + bridge + walk + margins) */}
      <section className="page">
        <p className="report-kicker">The numbers</p>
        <h2 className="report-h2 mt-1">Five-year condensed income statement</h2>
        <table className="mt-2 w-full text-[9.5px]">
          <thead>
            <tr className="border-b border-[#E5E7EB] text-left text-[#6B7280]">
              <th className="py-1 font-medium">Line item</th>
              {last5.map((p) => (
                <th key={p.fy} className="tabular-nums py-1 text-right font-medium">
                  FY{p.fy}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {analysis.model.incomeStatement.lineItems.map((li) => {
              const tail = li.values.slice(-5);
              const kind = rowKind(li.label);
              const emph = li.isTotal || li.isSubtotal;
              return (
                <tr
                  key={li.label}
                  className={`border-b border-[#F0EFED] ${emph ? "bg-[#F8F7F5] font-semibold" : ""}`}
                >
                  <td className="py-[3px] pr-2">{li.label}</td>
                  {tail.map((v, i) => (
                    <td key={i} className="tabular-nums py-[3px] text-right">
                      {formatReportCell(v, kind)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#E5E7EB] p-2" style={{ height: "68mm" }}>
            <p className="report-kicker">FCF bridge (latest FY)</p>
            <div className="h-[calc(100%-1rem)]">
              <FcfBridge analysis={analysis} id="report-chart-fcf" />
            </div>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] p-2" style={{ height: "68mm" }}>
            <p className="report-kicker">Operating income walk</p>
            <div className="h-[calc(100%-1rem)]">
              <OperatingWaterfall analysis={analysis} id="report-chart-wf" />
            </div>
          </div>
        </div>
        <div className="mt-3 flex-1">
          <p className="report-kicker">Margins (10y)</p>
          <div className="mt-1.5">
            <MarginSmallMultiples analysis={analysis} id="report-chart-margins" />
          </div>
        </div>
      </section>

      {/* PAGE 3 — Valuation · Quality (chart-driven; inline narratives only if present) */}
      <section className="page">
        <p className="report-kicker">Valuation · Quality · Risks</p>
        <h2 className="report-h2 mt-1">Forward-looking read</h2>

        <div className="mt-3 grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#E5E7EB] p-2">
            <p className="report-kicker">Multiples vs 5y band</p>
            <div className="mt-2">
              <MultiplesBand analysis={analysis} id="report-chart-mb" />
            </div>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] p-2">
            <p className="report-kicker">Quality flags</p>
            <div className="mt-2">
              <QualityFlagsGrid analysis={analysis} id="report-chart-qf" />
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-[#E5E7EB] p-2.5">
            <p className="report-caption">FCF yield (TTM)</p>
            <p className="tabular-nums text-[16px] font-semibold">
              {formatPercent(analysis.valuation.trailing.fcfYield, 2)}
            </p>
          </div>
          <div className="rounded-lg border border-[#E5E7EB] p-2.5">
            <p className="report-caption">ROIC (latest)</p>
            <p className="tabular-nums text-[16px] font-semibold">
              {formatPercent(analysis.ratios.summary.roicLatest, 1)}
            </p>
          </div>
          <div className="rounded-lg border border-[#E5E7EB] p-2.5">
            <p className="report-caption">Revenue CAGR 5y</p>
            <p className="tabular-nums text-[16px] font-semibold">
              {formatPercent(analysis.ratios.summary.revenueCAGR5, 1)}
            </p>
          </div>
        </div>

      </section>

      {/* PAGE 4 — Investment Thesis — the decision */}
      <section className="page">
        <p className="report-kicker">Investment thesis</p>
        <h2 className="report-h2 mt-1">Buy / Hold / Sell — with numbers</h2>
        {thesis ? (
          <article className="prose prose-thesis mt-2 max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
              {thesisRest || thesis}
            </ReactMarkdown>
          </article>
        ) : (
          <p className="mt-3 italic text-[#6B7280]">
            Run the Investment Thesis analysis to populate this page.
          </p>
        )}
      </section>

      {/* PAGE 5 — Appendix: Prompts & Models (course requirement) */}
      <section className="page">
        <p className="report-kicker">Appendix</p>
        <h2 className="report-h2 mt-1">Prompts &amp; models used</h2>
        <p className="report-body mt-2">
          Every narrative in this report was generated by{" "}
          <span className="font-mono">{process.env.AI_LLM_MODEL ?? "claude-sonnet-4-6"}</span>{" "}
          (Anthropic). Each prompt below is reproduced verbatim. web_search was enabled for the
          Risks and Investment Thesis prompts.
        </p>
        <div className="mt-3 space-y-2">
          {(Object.keys(prompts) as PromptId[]).map((pid) => {
            const p = prompts[pid];
            const s = steps[pid];
            return (
              <div key={pid} className="rounded-lg border border-[#E5E7EB] p-2">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold">{p.label}</p>
                    <p className="report-caption font-mono">{p.file}</p>
                  </div>
                  <div className="tabular-nums text-[8px] text-[#6B7280]">
                    model=claude-sonnet-4-6 · web_search={p.tools ? "on" : "off"} · max_tokens=
                    {p.maxTokens}
                    {s?.usage
                      ? ` · ${s.usage.input_tokens} in / ${s.usage.output_tokens} out / $${s.usage.cost_estimate_usd.toFixed(4)}`
                      : " · not run"}
                  </div>
                </div>
                <pre
                  className="mt-1 max-h-[18mm] overflow-hidden whitespace-pre-wrap rounded-md bg-[#F8F7F5] p-1.5 font-mono"
                  style={{ fontSize: 7, lineHeight: 1.3 }}
                >
{p.body}
                </pre>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
