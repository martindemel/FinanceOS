"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Analysis } from "@/lib/analysis";
import { CapitalAllocationChart } from "@/components/charts/capital-allocation";
import { Num } from "@/components/num";
import { useUiStore } from "@/stores/ui-store";
import { formatPercent } from "@/lib/format";

export function CapitalCard({ analysis }: { analysis: Analysis }) {
  const { unit } = useUiStore();
  const t = analysis.capital.fiveYearTotals;
  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle className="text-sm">Capital allocation (10 years + 5-year total)</CardTitle>
        <CardDescription>
          How management spends the cash it generates. CapEx = buying factories/servers. R&amp;D = inventing the next product. Buybacks = shrinking share count to boost per-share value. Dividends = mailing cash back to shareholders. M&amp;A = buying other companies. Good companies invest where returns are highest.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <CapitalAllocationChart analysis={analysis} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Bucket label="CapEx" help="Money spent on physical stuff — data centers, equipment, buildings." value={t.capex} pct={t.pctOfOcf.capex} unit={unit} />
          <Bucket label="R&D" help="Money spent inventing and improving the product." value={t.rd} pct={t.pctOfOcf.rd} unit={unit} />
          <Bucket label="Buybacks" help="Company buys its own shares back. Each remaining share owns a bigger slice." value={t.buybacks} pct={t.pctOfOcf.buybacks} unit={unit} />
          <Bucket label="Dividends" help="Cash mailed directly to shareholders every quarter." value={t.dividends} pct={t.pctOfOcf.dividends} unit={unit} />
          <Bucket label="M&A" help="Buying other companies (mergers & acquisitions)." value={t.acquisitions} pct={t.pctOfOcf.acquisitions} unit={unit} />
        </div>
        <p className="text-xs text-muted-foreground">
          5-year cumulative OCF: <Num value={t.cumulativeOcf} kind="money" unit={unit} />
          <span className="ml-1 italic">— total operating cash generated over 5 years (the pool they had to spend from).</span>
        </p>
      </CardContent>
    </Card>
  );
}

function Bucket({
  label,
  help,
  value,
  pct,
  unit,
}: {
  label: string;
  help: string;
  value: number;
  pct: number | null;
  unit: "usd" | "billions" | "millions";
}) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="tabular font-mono text-sm font-semibold">
        <Num value={value} kind="money" unit={unit} />
      </p>
      <p className="text-[10px] text-muted-foreground">{pct !== null ? `${formatPercent(pct, 0)} of OCF` : "—"}</p>
      <p className="mt-1 text-[10px] italic leading-snug text-muted-foreground">{help}</p>
    </div>
  );
}
