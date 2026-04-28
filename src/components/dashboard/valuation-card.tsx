"use client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Analysis } from "@/lib/analysis";
import { formatCompactMoney, formatMultiple, formatPercent } from "@/lib/format";

type MetricRow = {
  label: string;
  help: string;
  current: number | null;
  fiveYr?: { min: number; median: number; max: number } | null;
  fmt: (v: number | null) => string;
  higherIsCheaper?: boolean;
};

function statusBadge(current: number | null, band: { min: number; median: number; max: number } | null, higherIsCheaper = false) {
  if (current === null || !band) return null;
  const rel = (current - band.median) / Math.max(Math.abs(band.median), 0.0001);
  const cheap = (higherIsCheaper ? rel > 0.1 : rel < -0.1);
  const expensive = (higherIsCheaper ? rel < -0.1 : rel > 0.1);
  if (cheap) return <Badge className="bg-[var(--pos-600)] text-white">Cheap vs history</Badge>;
  if (expensive) return <Badge className="bg-[var(--neg-600)] text-white">Expensive vs history</Badge>;
  return <Badge variant="outline">Fair vs history</Badge>;
}

export function ValuationCard({ analysis }: { analysis: Analysis }) {
  const tr = analysis.valuation.trailing;
  const b = analysis.valuation.historicalBands;
  const rows: MetricRow[] = [
    { label: "P/E (TTM)", help: "Price ÷ earnings per share. How many years of profit you're paying for. Lower = cheaper.", current: tr.peTtm, fiveYr: b.pe, fmt: formatMultiple },
    { label: "EV/EBITDA", help: "Whole-company value ÷ cash-ish operating profit. Apples-to-apples across debt levels. Lower = cheaper.", current: tr.evEbitda, fiveYr: b.evEbitda, fmt: formatMultiple },
    { label: "EV/Revenue", help: "Whole-company value ÷ sales. Useful when profits are thin or negative. Lower = cheaper.", current: tr.evRevenue, fiveYr: b.evRevenue, fmt: formatMultiple },
    { label: "P/FCF", help: "Market cap ÷ free cash flow. Price tag on each $1 of real cash. Lower = cheaper.", current: tr.pFcf, fiveYr: b.pFcf, fmt: formatMultiple },
    { label: "P/B", help: "Market cap ÷ book value (net assets on the balance sheet). <1 often means priced below liquidation value.", current: tr.pBook, fmt: formatMultiple },
    { label: "FCF yield", help: "Free cash flow ÷ market cap. The cash-return rate on buying the whole company. Higher = cheaper.", current: tr.fcfYield, fmt: (v) => formatPercent(v, 2), higherIsCheaper: true },
    { label: "Earnings yield", help: "Net income ÷ market cap (the inverse of P/E). Compare to bond yields. Higher = cheaper.", current: tr.earningsYield, fmt: (v) => formatPercent(v, 2), higherIsCheaper: true },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Valuation snapshot</CardTitle>
        <CardDescription>
          Is the stock cheap, fair, or expensive right now? These ratios compare the price you pay to what the company actually produces — profit, cash, sales, assets. The badges compare today against the company&apos;s own 5-year history.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3">
          <div>
            <p className="text-[11px] text-muted-foreground">Price</p>
            <p className="tabular font-mono text-lg font-semibold">
              {tr.price !== null ? `$${tr.price.toFixed(2)}` : "—"}
            </p>
            <p className="text-[10px] italic text-muted-foreground">Latest share price.</p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Market cap</p>
            <p className="tabular font-mono text-lg font-semibold">{formatCompactMoney(tr.marketCap)}</p>
            <p className="text-[10px] italic text-muted-foreground">Price × shares. Sticker price of the equity.</p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Enterprise value</p>
            <p className="tabular font-mono text-lg font-semibold">{formatCompactMoney(tr.ev)}</p>
            <p className="text-[10px] italic text-muted-foreground">Market cap + debt − cash. Cost to buy the whole business.</p>
          </div>
        </div>
        <div className="mt-4 divide-y divide-border">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-[180px]">
                <div className="text-sm">{r.label}</div>
                <div className="text-[10px] italic leading-snug text-muted-foreground">{r.help}</div>
              </div>
              <div className="tabular font-mono text-sm pt-0.5">{r.fmt(r.current)}</div>
              <div className="hidden flex-1 px-3 text-[11px] text-muted-foreground md:block pt-0.5">
                {r.fiveYr
                  ? `5y ${r.fmt(r.fiveYr.min)} – ${r.fmt(r.fiveYr.median)} – ${r.fmt(r.fiveYr.max)}`
                  : ""}
              </div>
              <div className="ml-auto pt-0.5">{statusBadge(r.current, r.fiveYr ?? null, r.higherIsCheaper)}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
