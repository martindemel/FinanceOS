"use client";
import { Card, CardContent } from "@/components/ui/card";
import type { Analysis } from "@/lib/analysis";
import { Num, Delta, Pct } from "@/components/num";
import { useUiStore } from "@/stores/ui-store";
import { computeFcf } from "@/lib/finance/fcf";
import { values as lineValues } from "@/lib/xbrl";
import { motion } from "framer-motion";
import { ResponsiveContainer, AreaChart, Area } from "recharts";

type Kpi = {
  label: string;
  help: string;
  value: number | null;
  prev: number | null;
  spark: (number | null)[];
  margin?: number | null;
  hint?: string;
};

function Sparkline({ data }: { data: (number | null)[] }) {
  const series = data.map((v, i) => ({ i, v: v === null ? null : v }));
  return (
    <div className="h-7 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="kpi-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand-600)" stopOpacity={0.4} />
              <stop offset="100%" stopColor="var(--brand-600)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke="var(--brand-600)"
            strokeWidth={1.5}
            fill="url(#kpi-grad)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function KpiRow({ analysis }: { analysis: Analysis }) {
  const { unit } = useUiStore();
  const m = analysis.model;
  const rev = lineValues(m.incomeStatement, "Revenue") ?? [];
  const op = lineValues(m.incomeStatement, "Operating Income") ?? [];
  const ni = lineValues(m.incomeStatement, "Net Income") ?? [];
  const fcf = computeFcf(m).fcf;
  const eps = lineValues(m.incomeStatement, "EPS — Diluted") ?? [];
  const roic = analysis.ratios.series.roic;

  const latestIdx = m.periods.length - 1;
  const prevIdx = latestIdx - 1;

  const kpis: Kpi[] = [
    {
      label: "Revenue (FY)",
      help: "Total sales / top line. All the money customers paid the company this year, before any costs.",
      value: rev[latestIdx] ?? null,
      prev: rev[prevIdx] ?? null,
      spark: rev,
      hint: `5y CAGR ${analysis.ratios.summary.revenueCAGR5 !== null ? `${(analysis.ratios.summary.revenueCAGR5 * 100).toFixed(1)}%` : "—"}`,
    },
    {
      label: "Operating income",
      help: "Profit from the core business, after paying to build and run the product — but before interest and taxes.",
      value: op[latestIdx] ?? null,
      prev: op[prevIdx] ?? null,
      spark: op,
      margin: analysis.ratios.summary.operatingMarginLatest,
    },
    {
      label: "Net income",
      help: "The bottom line. What's left after every cost, interest, and tax — profit that belongs to shareholders.",
      value: ni[latestIdx] ?? null,
      prev: ni[prevIdx] ?? null,
      spark: ni,
      margin: analysis.ratios.summary.netMarginLatest,
    },
    {
      label: "Free cash flow",
      help: "Cash left over after running the business and reinvesting in it (CapEx). Real money — harder to fake than accounting profit.",
      value: fcf[latestIdx] ?? null,
      prev: fcf[prevIdx] ?? null,
      spark: fcf,
      margin: analysis.ratios.summary.fcfMarginLatest,
    },
    {
      label: "Diluted EPS",
      help: "Profit per share if every stock option were exercised. Your per-share slice of the profit.",
      value: eps[latestIdx] ?? null,
      prev: eps[prevIdx] ?? null,
      spark: eps,
      hint: "per share",
    },
    {
      label: "ROIC",
      help: "Return on invested capital. How many cents of profit per $1 of capital the company uses. Beats WACC? It's creating value.",
      value: roic[latestIdx] !== null ? roic[latestIdx]! * 100 : null,
      prev: roic[prevIdx] !== null ? roic[prevIdx]! * 100 : null,
      spark: roic.map((v) => (v !== null ? v * 100 : null)),
      hint: "vs WACC 8.5%",
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
      {kpis.map((k, idx) => {
        const isPct = k.label === "ROIC";
        const isEps = k.label.startsWith("Diluted");
        return (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.04, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <Card className="h-full">
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">{k.label}</div>
                <div className="mt-0.5 text-[10px] italic leading-snug text-muted-foreground">{k.help}</div>
                <div className="mt-1 flex items-baseline gap-2">
                  {isPct ? (
                    <span className="tabular font-mono text-2xl font-semibold">
                      {k.value !== null ? `${k.value.toFixed(1)}%` : "—"}
                    </span>
                  ) : isEps ? (
                    <span className="tabular font-mono text-2xl font-semibold">
                      {k.value !== null ? `$${k.value.toFixed(2)}` : "—"}
                    </span>
                  ) : (
                    <Num value={k.value} kind="money" unit={unit} className="text-2xl font-semibold" />
                  )}
                  <Delta current={k.value} previous={k.prev} />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {k.margin !== undefined && k.margin !== null ? (
                      <>margin <Pct value={k.margin} digits={1} /></>
                    ) : k.hint ? (
                      k.hint
                    ) : null}
                  </span>
                </div>
                <div className="mt-1">
                  <Sparkline data={k.spark} />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
