import { NextRequest } from "next/server";
import { baseUrl, withBrowser } from "@/lib/puppeteer";
import { runFullIngest } from "@/lib/ingest";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const ticker = url.searchParams.get("ticker")?.toUpperCase();
  const accession = url.searchParams.get("accession");
  if (!ticker) return new Response("Missing ticker", { status: 400 });
  try {
    // Pre-warm the ingest so Puppeteer's page load is fast (all JSON is cached on disk by this point).
    const analysis = await runFullIngest(ticker, accession ?? undefined);
    const reportUrl = `${baseUrl()}/report?ticker=${ticker}${accession ? `&accession=${accession}` : ""}`;
    const pdf = await withBrowser(async (browser) => {
      const page = await browser.newPage();
      try {
        // A4 portrait at 96 DPI: 794 × 1123 px. Device-scale 2 for sharp charts.
        await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });
        await page.goto(reportUrl, { waitUntil: "networkidle0", timeout: 120_000 });
        await page.emulateMediaType("print");
        await page.waitForSelector('[data-report-ready="true"]', { timeout: 30_000 });
        const buffer = await page.pdf({
          format: "A4",
          landscape: false,
          printBackground: true,
          preferCSSPageSize: true,
          margin: { top: "14mm", bottom: "14mm", left: "14mm", right: "14mm" },
        });
        return buffer;
      } finally {
        await page.close();
      }
    });
    const filename = `${ticker.toLowerCase()}-fy${analysis.meta.fiscalYear}-storytelling.pdf`;
    return new Response(pdf as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(`PDF generation failed: ${message}`, { status: 500 });
  }
}
