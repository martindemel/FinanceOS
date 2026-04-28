"use client";

import { useAnalysis } from "@/hooks/use-analysis";
import { useUiStore } from "@/stores/ui-store";
import { Header } from "@/components/dashboard/header";
import { KpiRow } from "@/components/dashboard/kpi-row";
import { ThesisCard } from "@/components/dashboard/thesis-card";
import { ValuationCard } from "@/components/dashboard/valuation-card";
import { DcfCard } from "@/components/dashboard/dcf-card";
import { CapitalCard } from "@/components/dashboard/capital-card";
import { NewsStrip } from "@/components/dashboard/news-strip";
import { StatementsGrid } from "@/components/dashboard/statements-grid";
import { AiTabs } from "@/components/dashboard/ai-tabs";
import { PromptsPanel } from "@/components/dashboard/prompts-panel";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { ShortcutsDialog } from "@/components/dashboard/shortcuts-dialog";
import { RequestLog } from "@/components/dashboard/request-log";
import { RevenueTrend } from "@/components/charts/revenue-trend";
import { OperatingWaterfall } from "@/components/charts/operating-waterfall";
import { IncomeSankey } from "@/components/charts/income-sankey";
import { ExpenseMix } from "@/components/charts/expense-mix";
import { MarginSmallMultiples } from "@/components/charts/margin-small-multiples";
import { FcfBridge } from "@/components/charts/fcf-bridge";
import { ReturnsProfile } from "@/components/charts/returns-profile";
import { MultiplesBand } from "@/components/charts/multiples-band";
import { PeerMultiples } from "@/components/charts/peer-multiples";
import { QualityFlagsGrid } from "@/components/charts/quality-flags";
import { SegmentRevenue } from "@/components/charts/segment-revenue";
import { ChartCard } from "@/components/charts/chart-card";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { Analysis } from "@/lib/analysis";
import { motion } from "framer-motion";

type Props = {
  ticker: string;
  accession?: string;
  prompts: Record<string, { label: string; body: string; file: string; tools: boolean; maxTokens: number }>;
};

export function DashboardShell({ ticker, accession, prompts }: Props) {
  const analysis = useAnalysis(ticker, accession);
  const { peerTicker } = useUiStore();
  const peer = useQuery({
    queryKey: ["analysis-peer", peerTicker],
    enabled: Boolean(peerTicker),
    queryFn: async (): Promise<Analysis | null> => {
      if (!peerTicker) return null;
      const res = await fetch(`/api/analysis?ticker=${peerTicker}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load peer analysis");
      return res.json();
    },
    staleTime: 30 * 60 * 1000,
  });
  const peerAnalyses: Analysis[] = peer.data ? [peer.data] : [];

  return (
    <div className="min-h-screen bg-background">
      <Header ticker={ticker} accession={accession} />
      <main className="mx-auto max-w-[1440px] space-y-6 px-6 py-6">
        {analysis.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Failed to load analysis</AlertTitle>
            <AlertDescription>{(analysis.error as Error).message}</AlertDescription>
          </Alert>
        ) : null}

        {analysis.data ? (
          <>
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-2"
            >
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="text-2xl font-semibold tracking-tight">
                  {analysis.data.meta.entityName}
                </h1>
                <span className="tabular font-mono text-sm text-muted-foreground">
                  {analysis.data.meta.ticker} · FY{analysis.data.meta.fiscalYear} 10-K · Filed {analysis.data.meta.filingDate}
                </span>
                <a
                  href={`https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${analysis.data.meta.cik}&type=10-K`}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto text-xs text-[var(--brand-600)] underline"
                >
                  View on SEC.gov
                </a>
              </div>
            </motion.section>

            <KpiRow analysis={analysis.data} />

            <ThesisCard
              analysis={analysis.data}
              onRun={() => window.dispatchEvent(new CustomEvent("ais:run-thesis"))}
            />

            <div className="grid gap-4 lg:grid-cols-2">
              <ValuationCard analysis={analysis.data} />
              <DcfCard analysis={analysis.data} />
            </div>

            <div className="grid gap-4 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <CapitalCard analysis={analysis.data} />
              </div>
              <div className="lg:col-span-2">
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle className="text-sm">Quality of earnings</CardTitle>
                    <CardDescription>
                      Red-flag checks on whether the reported profit is trustworthy — does the profit match actual cash, is too much pay in stock, are taxes odd, is debt piling up? Fewer/greener flags = healthier.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <QualityFlagsGrid analysis={analysis.data} />
                  </CardContent>
                </Card>
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Recent news</CardTitle>
                <CardDescription>
                  Last 30 days of headlines about this company — the outside story that investors are reading right now.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <NewsStrip news={analysis.data.news} />
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-3">
              <ChartCard
                title="Revenue, op income, net income, FCF"
                description="Total sales (Revenue), profit from running the business (Operating income), profit after everything incl. taxes (Net income), and cash left over (Free cash flow) — 10-year history. Up-and-to-the-right is good."
                className="lg:col-span-2"
              >
                <RevenueTrend analysis={analysis.data} peerAnalysis={peer.data ?? null} />
              </ChartCard>
              <ChartCard
                title="Expense mix"
                description="Where the money gets spent — R&D builds the product, Sales & Marketing sells it, G&A keeps the lights on (office, HR, legal)."
              >
                <ExpenseMix analysis={analysis.data} />
              </ChartCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="FCF bridge (latest FY)"
                description="Walks from accounting profit (Net income) to real cash in the bank (Free cash flow). Adds back non-cash charges, adjusts for working capital, subtracts money spent on factories/equipment (CapEx)."
              >
                <FcfBridge analysis={analysis.data} />
              </ChartCard>
              <ChartCard
                title="Returns profile"
                description="How much profit the company earns per $1 of owner money (ROE), total invested capital (ROIC), or total assets (ROA). Higher bars = more efficient. Compared against the cost of that capital (WACC)."
              >
                <ReturnsProfile analysis={analysis.data} />
              </ChartCard>
            </div>

            <ChartCard
              title="Operating income walk (latest FY)"
              description="Start with Revenue at the top, subtract what it cost to make the product (COGS) and run the company (OpEx) — what's left is Operating Income. Shows where each dollar of revenue goes."
            >
              <OperatingWaterfall analysis={analysis.data} />
            </ChartCard>

            <ChartCard
              title="Revenue flow (Sankey, latest FY)"
              description="Every dollar of Revenue, traced end-to-end: splits into Cost of Revenue vs Gross Profit, then Gross Profit splits across R&D, Sales & Marketing, G&A, and Operating Income, and finally Operating Income splits into Taxes, non-operating items, and Net Income. Width of each ribbon = dollars."
            >
              <IncomeSankey analysis={analysis.data} />
            </ChartCard>

            <ChartCard
              title="Margins (small multiples)"
              description="What % of each $1 of revenue turns into profit at each stage — Gross (after making it), Operating (after running the company), Net (after everything). Higher = more pricing power / efficiency."
            >
              <MarginSmallMultiples analysis={analysis.data} />
            </ChartCard>

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="Multiples vs own 5-year band"
                description="Is the stock cheaper or pricier than it has been over the last 5 years on its own numbers? Dot below the band = cheap, above = expensive vs its own history."
              >
                <MultiplesBand analysis={analysis.data} />
              </ChartCard>
              <ChartCard
                title="Peer multiples"
                description={
                  peerAnalyses.length > 0 || analysis.data.peers.length > 0
                    ? `Same valuation ratios for ${analysis.data.meta.ticker} vs its competitors. Lower bar than peers = relatively cheap; higher = relatively expensive.`
                    : "Side-by-side valuation vs competitors — pick a peer from the header dropdown to compare."
                }
              >
                {peerAnalyses.length > 0 ? (
                  <PeerMultiples analysis={analysis.data} peers={peerAnalyses} metric="pe" />
                ) : (
                  <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                    <p>Pick a peer from the header dropdown (curated list: {analysis.data.peers.join(", ") || "—"}) to overlay comparable multiples.</p>
                  </div>
                )}
              </ChartCard>
            </div>

            <ChartCard
              title="Segments"
              description="Revenue broken down by business line or region (e.g., Cloud vs Ads vs YouTube). Shows which parts of the company are growing vs shrinking."
            >
              <SegmentRevenue analysis={analysis.data} />
            </ChartCard>

            <AiTabs analysis={analysis.data} />

            <StatementsGrid analysis={analysis.data} />

            <PromptsPanel analysis={analysis.data} prompts={prompts} />

            <footer className="pb-6 pt-4 text-center text-xs text-muted-foreground">
              <p>
                AI Equity Storytelling — stateless local dashboard. Source: SEC EDGAR XBRL + Finnhub + Anthropic Claude Sonnet 4.6.
                SEC filings are public domain; AI narrative paraphrases and attributes.
              </p>
            </footer>
          </>
        ) : (
          <LoadingSkeleton />
        )}
      </main>

      <CommandPalette ticker={ticker} />
      <ShortcutsDialog />
      <RequestLog ticker={ticker} />
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-1/3" />
      <div className="grid gap-3 md:grid-cols-6">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-64 w-full" />
      <p className="text-center text-xs text-muted-foreground">
        Fetching SEC XBRL company facts and building the analysis… This may take up to 30 seconds on first load.
      </p>
    </div>
  );
}
