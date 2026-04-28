"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DcfSensitivity } from "@/components/charts/dcf-sensitivity";
import type { Analysis } from "@/lib/analysis";
import { formatPercent } from "@/lib/format";

export function DcfCard({ analysis }: { analysis: Analysis }) {
  const dcf = analysis.valuation.dcf;
  const reverse = analysis.valuation.reverseDcf;
  const price = analysis.valuation.trailing.price;
  const mos =
    dcf && price && price > 0 ? (dcf.intrinsicValuePerShare - price) / price : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Discounted cash flow</CardTitle>
        <CardDescription>
          Estimates what a share is actually worth by projecting cash the company will throw off over the next ~5 years, plus everything after, and discounting it back to today&apos;s dollars. If intrinsic value &gt; price → there&apos;s a &ldquo;margin of safety.&rdquo; The reverse-DCF flips it: given today&apos;s price, what growth is the market already assuming?
        </CardDescription>
      </CardHeader>
      <CardContent>
        {dcf ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Metric
                label="Intrinsic value / share"
                value={`$${dcf.intrinsicValuePerShare.toFixed(2)}`}
                help="What the model says a share is worth based on future cash."
              />
              <Metric
                label="Current price"
                value={price !== null ? `$${price.toFixed(2)}` : "—"}
                help="What the market charges for a share right now."
              />
              <Metric
                label="Margin of safety"
                value={mos !== null ? `${(mos * 100).toFixed(1)}%` : "—"}
                tone={mos === null ? undefined : mos > 0.15 ? "pos" : mos < -0.15 ? "neg" : undefined}
                help="Gap between intrinsic and price. Positive = potential upside, negative = already pricey."
              />
              <Metric
                label="WACC / terminal"
                value={`${(dcf.inputs.wacc * 100).toFixed(2)}% / ${(dcf.inputs.terminalGrowth * 100).toFixed(1)}%`}
                help="Discount rate (cost of capital) and the long-run growth rate we assume forever after year 5."
              />
            </div>
            <DcfSensitivity analysis={analysis} />
            {reverse ? (
              <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs">
                <p>
                  <strong>Reverse DCF —</strong> at the current price, the market is pricing in an FCF CAGR of{" "}
                  <span className="tabular font-mono text-sm font-medium text-foreground">
                    {formatPercent(reverse.impliedFcfGrowth, 1)}
                  </span>{" "}
                  over the next 5 years (assuming {formatPercent(reverse.assumedWacc, 2)} WACC / {formatPercent(reverse.assumedTerminalGrowth, 1)} terminal).
                  {reverse.realized5yFcfCagr !== null ? (
                    <> Realized 5-year CAGR: <span className="tabular font-mono">{formatPercent(reverse.realized5yFcfCagr, 1)}</span>.</>
                  ) : null}{" "}
                  {reverse.expectationGap === "bull" ? (
                    <Badge className="ml-1 bg-[var(--pos-600)] text-white">Market expects acceleration</Badge>
                  ) : reverse.expectationGap === "bear" ? (
                    <Badge className="ml-1 bg-[var(--neg-600)] text-white">Market expects deceleration</Badge>
                  ) : reverse.expectationGap === "neutral" ? (
                    <Badge variant="outline" className="ml-1">In-line with history</Badge>
                  ) : null}
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">DCF unavailable — missing FCF or shares outstanding.</p>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value, tone, help }: { label: string; value: string; tone?: "pos" | "neg"; help?: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p
        className={`tabular font-mono text-lg font-semibold ${
          tone === "pos" ? "text-[var(--pos-600)]" : tone === "neg" ? "text-[var(--neg-600)]" : ""
        }`}
      >
        {value}
      </p>
      {help ? <p className="mt-0.5 text-[10px] italic leading-snug text-muted-foreground">{help}</p> : null}
    </div>
  );
}
