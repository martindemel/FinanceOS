import { NextRequest } from "next/server";
import pptxgen from "pptxgenjs";
import { runFullIngest } from "@/lib/ingest";
import { loadAllCachedSteps } from "@/lib/report/data";
import { PROMPTS, PROMPT_ORDER } from "@/prompts";
import { baseUrl, withBrowser } from "@/lib/puppeteer";
import { values as lineValues } from "@/lib/xbrl";
import { formatMoney } from "@/lib/format";
import { computeFcf } from "@/lib/finance/fcf";

export const runtime = "nodejs";
export const maxDuration = 300;

const BLUE = "2563EB";
const BLUE_DARK = "1D4ED8";
const INK = "1A1A1A";
const MUTED = "6B7280";

type ChartId =
  | "revenue-trend"
  | "operating-waterfall"
  | "expense-mix"
  | "margins"
  | "fcf-bridge"
  | "capital-allocation"
  | "returns-profile"
  | "multiples-band"
  | "dcf-sensitivity"
  | "quality-flags";

async function capturePng(chart: ChartId, ticker: string, accession: string | null): Promise<string> {
  const url = `${baseUrl()}/charts/${chart}?ticker=${ticker}${accession ? `&accession=${accession}` : ""}`;
  return withBrowser(async (browser) => {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });
      await page.goto(url, { waitUntil: "networkidle0", timeout: 120_000 });
      await page.waitForSelector("[data-chart-ready]", { timeout: 30_000 });
      await new Promise((r) => setTimeout(r, 400));
      const buffer = (await page.screenshot({ type: "png", omitBackground: false })) as Buffer;
      return `data:image/png;base64,${buffer.toString("base64")}`;
    } finally {
      await page.close();
    }
  });
}

function extractTldrBullets(text: string | undefined): string[] {
  if (!text) return [];
  const m = text.match(/TLDR[\s\S]*?\n([\s\S]*?)(?=\n(?:##|BULF|\*\*BULF))/i);
  if (!m) return [];
  return m[1]
    .split("\n")
    .map((l) => l.replace(/^[-*]\s+/, "").trim())
    .filter(Boolean)
    .slice(0, 5);
}

function extractBulf(text: string | undefined): string {
  if (!text) return "";
  const m = text.match(/BULF[\s\S]*?\n([\s\S]*?)(?=\n(?:##|###|The Arc|Revenue|Margins))/i);
  return m ? m[1].trim() : "";
}

function stripMd(s: string): string {
  return s.replace(/[*_#>`]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const ticker = url.searchParams.get("ticker")?.toUpperCase();
  const accession = url.searchParams.get("accession");
  if (!ticker) return new Response("Missing ticker", { status: 400 });

  try {
    const analysis = await runFullIngest(ticker, accession ?? undefined);
    const steps = await loadAllCachedSteps(analysis);
    const story = steps.story?.text;
    const bullets = extractTldrBullets(story);
    const bulf = extractBulf(story);

    const charts: { id: ChartId; png: string }[] = await Promise.all(
      (
        [
          "revenue-trend",
          "operating-waterfall",
          "expense-mix",
          "fcf-bridge",
          "capital-allocation",
          "multiples-band",
          "dcf-sensitivity",
          "returns-profile",
          "quality-flags",
        ] as ChartId[]
      ).map(async (id) => ({ id, png: await capturePng(id, ticker, accession ?? null) })),
    );
    const chartMap = Object.fromEntries(charts.map((c) => [c.id, c.png])) as Record<ChartId, string>;

    const p = new pptxgen();
    p.layout = "LAYOUT_WIDE"; // 13.33 × 7.5
    p.title = `${analysis.meta.entityName} — FY${analysis.meta.fiscalYear} — AI Storytelling`;
    p.author = "AI Equity Storytelling";

    // Slide 1 — Title
    const s1 = p.addSlide();
    s1.background = { color: "FFFFFF" };
    s1.addShape("rect", { x: 0, y: 0, w: 13.33, h: 1.2, fill: { color: BLUE } });
    s1.addText(`${analysis.meta.entityName}`, {
      x: 0.5, y: 0.2, w: 12.3, h: 0.6,
      fontSize: 32, color: "FFFFFF", bold: true, fontFace: "Calibri",
    });
    s1.addText(`${analysis.meta.ticker} · FY${analysis.meta.fiscalYear} 10-K · Filed ${analysis.meta.filingDate}`, {
      x: 0.5, y: 0.75, w: 12.3, h: 0.4,
      fontSize: 14, color: "DBEAFE", fontFace: "Calibri",
    });
    s1.addText("AI-Powered Narrative — Buy / Hold / Sell Decision Report", {
      x: 0.5, y: 2.5, w: 12.3, h: 0.6, fontSize: 22, color: INK, fontFace: "Calibri",
    });
    s1.addText("Generated with Claude Sonnet 4.6 · All numbers from SEC XBRL Company Facts", {
      x: 0.5, y: 3.2, w: 12.3, h: 0.4, fontSize: 12, color: MUTED, fontFace: "Calibri",
    });
    s1.addText(`Generated: ${new Date(analysis.meta.generatedAt).toLocaleString()}`, {
      x: 0.5, y: 6.9, w: 12.3, h: 0.3, fontSize: 10, color: MUTED, fontFace: "Calibri",
    });

    // Slide 2 — TLDR
    const s2 = p.addSlide();
    s2.addText("TLDR — Too Long; Didn't Read", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    if (bullets.length === 0) {
      s2.addText("Run the Story analysis (AI Narrative panel) to populate the TLDR bullets.", {
        x: 0.5, y: 1.5, w: 12.3, h: 1, fontSize: 14, italic: true, color: MUTED,
      });
    } else {
      bullets.forEach((b, i) => {
        s2.addText(stripMd(b), {
          x: 0.6, y: 1.2 + i * 1.0, w: 12.0, h: 0.9, fontSize: 18, color: INK, bullet: { code: "25A0" },
        });
      });
    }

    // Slide 3 — BULF
    const s3 = p.addSlide();
    s3.addText("BULF — Bottom Line Up Front", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    const latestIdx = analysis.model.periods.length - 1;
    const rev = lineValues(analysis.model.incomeStatement, "Revenue")?.[latestIdx] ?? null;
    s3.addText(
      [
        { text: "Headline KPI: ", options: { fontSize: 16, color: MUTED } },
        { text: `Revenue ${formatMoney(rev, "billions")}`, options: { fontSize: 28, bold: true, color: INK } },
      ],
      { x: 0.5, y: 1.1, w: 12.3, h: 0.8 },
    );
    s3.addText(bulf || "Run the Story analysis to populate the BULF paragraph.", {
      x: 0.5, y: 2.2, w: 12.3, h: 4,
      fontSize: 15, color: INK, valign: "top",
    });

    // Slide 4 — The Story
    const s4 = p.addSlide();
    s4.addText("The Story", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    s4.addText(stripMd(story ?? "Run the Story analysis."), {
      x: 0.5, y: 1.0, w: 12.3, h: 6.1, fontSize: 11, color: INK, valign: "top",
    });

    // Slide 5 — Key Numbers table
    const s5 = p.addSlide();
    s5.addText("Key Numbers — 5-year condensed income statement", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    const last5 = analysis.model.periods.slice(-5);
    const header = [
      { text: "Line item", options: { bold: true, fill: { color: "F8F7F5" }, color: MUTED } },
      ...last5.map((pp) => ({ text: `FY${pp.fy}`, options: { bold: true, fill: { color: "F8F7F5" }, color: MUTED, align: "right" as const } })),
    ];
    const rows = analysis.model.incomeStatement.lineItems.map((li) => {
      const tail = li.values.slice(-5);
      return [
        { text: li.label, options: { bold: li.isTotal || li.isSubtotal } },
        ...tail.map((v) => ({
          text: v === null ? "—" : formatMoney(v, "billions"),
          options: { align: "right" as const, fontFace: "Consolas", bold: li.isTotal || li.isSubtotal },
        })),
      ];
    });
    s5.addTable([header, ...rows], { x: 0.5, y: 1.0, w: 12.3, fontSize: 9, colW: [3.5, 1.76, 1.76, 1.76, 1.76, 1.76] });

    // Slide 6 — Charts A
    const s6 = p.addSlide();
    s6.addText("Charts — Revenue, Operating Walk, Expense Mix", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    s6.addImage({ data: chartMap["revenue-trend"], x: 0.3, y: 1.0, w: 6.5, h: 6.0 });
    s6.addImage({ data: chartMap["operating-waterfall"], x: 6.9, y: 1.0, w: 6.2, h: 3.0 });
    s6.addImage({ data: chartMap["expense-mix"], x: 6.9, y: 4.1, w: 6.2, h: 2.9 });

    // Slide 7 — Charts B
    const s7 = p.addSlide();
    s7.addText("Charts — FCF Bridge, Capital Allocation, Multiples Band", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    s7.addImage({ data: chartMap["fcf-bridge"], x: 0.3, y: 1.0, w: 6.3, h: 3.0 });
    s7.addImage({ data: chartMap["capital-allocation"], x: 0.3, y: 4.1, w: 6.3, h: 2.9 });
    s7.addImage({ data: chartMap["multiples-band"], x: 6.8, y: 1.0, w: 6.3, h: 6.0 });

    // Slide 8 — Risks
    const s8 = p.addSlide();
    s8.addText("Risks & Outlook", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    s8.addText(stripMd(steps.risks?.text ?? "Run the Risks analysis."), {
      x: 0.5, y: 1.0, w: 12.3, h: 6.1, fontSize: 11, color: INK, valign: "top",
    });

    // Slide 9 — Valuation + Quality
    const s9 = p.addSlide();
    s9.addText("Valuation + Quality of Earnings", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    s9.addText(stripMd(steps.valuation?.text ?? "Run the Valuation analysis."), {
      x: 0.5, y: 1.0, w: 6.1, h: 6.1, fontSize: 10, color: INK, valign: "top",
    });
    s9.addText(stripMd(steps.quality?.text ?? "Run the Quality analysis."), {
      x: 6.8, y: 1.0, w: 6.1, h: 6.1, fontSize: 10, color: INK, valign: "top",
    });

    // Slide 10 — Investment Thesis
    const s10 = p.addSlide();
    s10.background = { color: "F8F7F5" };
    s10.addShape("rect", { x: 0, y: 0, w: 13.33, h: 0.8, fill: { color: BLUE_DARK } });
    s10.addText("Investment Thesis — Buy / Hold / Sell", {
      x: 0.5, y: 0.15, w: 12.3, h: 0.5, fontSize: 22, bold: true, color: "FFFFFF",
    });
    s10.addText(stripMd(steps.thesis?.text ?? "Run the Investment Thesis analysis."), {
      x: 0.5, y: 1.1, w: 12.3, h: 6.0, fontSize: 12, color: INK, valign: "top",
    });

    // Slide 11 — Appendix: Prompts & Models
    const s11 = p.addSlide();
    s11.addText("Appendix — Prompts & Models Used", { x: 0.5, y: 0.3, w: 12.3, h: 0.5, fontSize: 20, bold: true, color: BLUE });
    s11.addText(
      "Every AI narrative on the preceding slides was generated by claude-sonnet-4-6 (Anthropic). Prompt files are listed below, with web_search usage and token metadata.",
      { x: 0.5, y: 0.9, w: 12.3, h: 0.5, fontSize: 10, color: MUTED },
    );
    const promptRows = PROMPT_ORDER.map((pid) => {
      const pp = PROMPTS[pid];
      const s = steps[pid];
      const tokens = s?.usage
        ? `${s.usage.input_tokens} in · ${s.usage.output_tokens} out · ${s.usage.cache_read_tokens} cached · $${s.usage.cost_estimate_usd.toFixed(4)}`
        : "not run";
      return [
        { text: pp.label, options: { bold: true } },
        { text: pp.file, options: { fontFace: "Consolas" } },
        { text: pp.tools ? "on" : "off", options: { align: "center" as const } },
        { text: String(pp.maxTokens), options: { align: "right" as const, fontFace: "Consolas" } },
        { text: tokens, options: { fontFace: "Consolas", color: MUTED, fontSize: 9 } },
      ];
    });
    s11.addTable(
      [
        [
          { text: "Prompt", options: { bold: true, fill: { color: "F8F7F5" } } },
          { text: "File", options: { bold: true, fill: { color: "F8F7F5" } } },
          { text: "web_search", options: { bold: true, fill: { color: "F8F7F5" } } },
          { text: "max_tokens", options: { bold: true, fill: { color: "F8F7F5" } } },
          { text: "Usage (if run)", options: { bold: true, fill: { color: "F8F7F5" } } },
        ],
        ...promptRows,
      ],
      { x: 0.5, y: 1.5, w: 12.3, fontSize: 10, colW: [2.8, 2.6, 1.6, 1.5, 3.8] },
    );
    s11.addText(`FCF data: SEC EDGAR XBRL. Market data: Finnhub. Generated: ${new Date().toISOString()}`, {
      x: 0.5, y: 6.9, w: 12.3, h: 0.4, fontSize: 9, color: MUTED,
    });

    // Output as nodebuffer
    const buffer = (await p.write({ outputType: "nodebuffer" })) as Buffer;
    const filename = `${ticker.toLowerCase()}-fy${analysis.meta.fiscalYear}-storytelling.pptx`;
    return new Response(buffer as unknown as BodyInit, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(`PPTX generation failed: ${message}`, { status: 500 });
  }
}
