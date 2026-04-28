import { runFullIngest } from "@/lib/ingest";
import { RevenueTrend } from "@/components/charts/revenue-trend";
import { OperatingWaterfall } from "@/components/charts/operating-waterfall";
import { ExpenseMix } from "@/components/charts/expense-mix";
import { MarginSmallMultiples } from "@/components/charts/margin-small-multiples";
import { FcfBridge } from "@/components/charts/fcf-bridge";
import { CapitalAllocationChart } from "@/components/charts/capital-allocation";
import { ReturnsProfile } from "@/components/charts/returns-profile";
import { MultiplesBand } from "@/components/charts/multiples-band";
import { DcfSensitivity } from "@/components/charts/dcf-sensitivity";
import { QualityFlagsGrid } from "@/components/charts/quality-flags";

export const dynamic = "force-dynamic";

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

export default async function ChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ chart: string }>;
  searchParams: Promise<{ ticker?: string; accession?: string }>;
}) {
  const p = await params;
  const sp = await searchParams;
  const ticker = (sp.ticker ?? process.env.DEFAULT_TICKER ?? "GOOG").toUpperCase();
  const analysis = await runFullIngest(ticker, sp.accession);
  const chart = p.chart as ChartId;

  const Inner = () => {
    switch (chart) {
      case "revenue-trend":
        return <RevenueTrend analysis={analysis} />;
      case "operating-waterfall":
        return <OperatingWaterfall analysis={analysis} />;
      case "expense-mix":
        return <ExpenseMix analysis={analysis} />;
      case "margins":
        return <MarginSmallMultiples analysis={analysis} />;
      case "fcf-bridge":
        return <FcfBridge analysis={analysis} />;
      case "capital-allocation":
        return <CapitalAllocationChart analysis={analysis} />;
      case "returns-profile":
        return <ReturnsProfile analysis={analysis} />;
      case "multiples-band":
        return <MultiplesBand analysis={analysis} />;
      case "dcf-sensitivity":
        return <DcfSensitivity analysis={analysis} />;
      case "quality-flags":
        return <QualityFlagsGrid analysis={analysis} />;
      default:
        return <p>Unknown chart: {chart}</p>;
    }
  };

  return (
    <div
      className="flex min-h-screen w-full items-center justify-center bg-white p-8"
      data-chart-ready
    >
      <div className="w-full max-w-[1560px]" style={{ minHeight: 760 }}>
        <Inner />
      </div>
    </div>
  );
}
