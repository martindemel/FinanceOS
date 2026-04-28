import { runFullIngest } from "@/lib/ingest";
import { loadAllCachedSteps } from "@/lib/report/data";
import { PROMPTS } from "@/prompts";
import { ReportDocument } from "@/components/report/report-document";
import "./report.css";

export const dynamic = "force-dynamic";

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ ticker?: string; accession?: string }>;
}) {
  const sp = await searchParams;
  const ticker = (sp.ticker ?? process.env.DEFAULT_TICKER ?? "GOOG").toUpperCase();
  const analysis = await runFullIngest(ticker, sp.accession);
  const steps = await loadAllCachedSteps(analysis);
  return (
    <div className="bg-white text-black">
      <ReportDocument analysis={analysis} steps={steps} prompts={PROMPTS} />
    </div>
  );
}
