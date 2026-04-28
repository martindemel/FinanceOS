"use client";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  YAxis,
} from "recharts";
import type { Analysis } from "@/lib/analysis";
import { formatPercent } from "@/lib/format";

function Sparkline({
  title,
  data,
  latest,
}: {
  title: string;
  data: (number | null)[];
  latest: number | null;
}) {
  const series = data.map((v, i) => ({ i, v: v === null ? null : v * 100 }));
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-muted-foreground">{title}</span>
        <span className="tabular font-mono text-sm font-medium">
          {formatPercent(latest, 1)}
        </span>
      </div>
      <div className="mt-1 h-14">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 2, right: 2, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${title}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand-600)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--brand-600)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
            <Tooltip
              formatter={(v) => (typeof v === "number" ? `${v.toFixed(1)}%` : String(v))}
              labelFormatter={() => ""}
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 6,
                fontSize: 11,
              }}
            />
            <Area
              type="monotone"
              dataKey="v"
              stroke="var(--brand-600)"
              strokeWidth={1.5}
              fill={`url(#grad-${title})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function MarginSmallMultiples({
  analysis,
  id = "chart-margins",
}: {
  analysis: Analysis;
  id?: string;
}) {
  const s = analysis.ratios.series;
  return (
    <div id={id} className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Sparkline title="Gross margin" data={s.grossMargin} latest={analysis.ratios.summary.grossMarginLatest} />
      <Sparkline
        title="Operating margin"
        data={s.operatingMargin}
        latest={analysis.ratios.summary.operatingMarginLatest}
      />
      <Sparkline title="Net margin" data={s.netMargin} latest={analysis.ratios.summary.netMarginLatest} />
      <Sparkline title="FCF margin" data={s.fcfMargin} latest={analysis.ratios.summary.fcfMarginLatest} />
    </div>
  );
}
