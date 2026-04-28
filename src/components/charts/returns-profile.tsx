"use client";
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import type { Analysis } from "@/lib/analysis";
import { formatPercent } from "@/lib/format";

const config: ChartConfig = {
  roe: { label: "ROE", color: "var(--chart-1)" },
  roic: { label: "ROIC", color: "var(--chart-2)" },
  roa: { label: "ROA", color: "var(--chart-3)" },
};

export function ReturnsProfile({
  analysis,
  id = "chart-returns",
  wacc = 0.085,
}: {
  analysis: Analysis;
  id?: string;
  wacc?: number;
}) {
  const s = analysis.ratios.series;
  const data = analysis.model.periods.map((p, i) => ({
    fy: p.fy,
    roe: s.roe[i] !== null ? s.roe[i]! * 100 : null,
    roic: s.roic[i] !== null ? s.roic[i]! * 100 : null,
    roa: s.roa[i] !== null ? s.roa[i]! * 100 : null,
  }));
  return (
    <ChartContainer id={id} config={config} className="min-h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 18, left: 6, bottom: 6 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="fy" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
          <YAxis
            tickFormatter={(v: number) => `${v.toFixed(0)}%`}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11 }}
            width={48}
          />
          <Tooltip
            formatter={(v) => (typeof v === "number" ? `${v.toFixed(1)}%` : String(v))}
            labelFormatter={(l) => `FY${l}`}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <ReferenceLine
            y={wacc * 100}
            stroke="var(--muted-foreground)"
            strokeDasharray="4 4"
            label={{ value: `WACC ${formatPercent(wacc, 1)}`, position: "right", fontSize: 10, fill: "var(--muted-foreground)" }}
          />
          <Line type="monotone" dataKey="roe" stroke="var(--chart-1)" strokeWidth={2} dot={false} name="ROE" />
          <Line type="monotone" dataKey="roic" stroke="var(--chart-2)" strokeWidth={2.5} dot={false} name="ROIC" />
          <Line type="monotone" dataKey="roa" stroke="var(--chart-3)" strokeWidth={2} dot={false} name="ROA" />
        </LineChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
