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
} from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import type { Analysis } from "@/lib/analysis";
import { values as lineValues } from "@/lib/xbrl";
import { computeFcf } from "@/lib/finance/fcf";
import { formatMoney } from "@/lib/format";

const config: ChartConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
  operating: { label: "Operating Income", color: "var(--chart-2)" },
  net: { label: "Net Income", color: "var(--chart-3)" },
  fcf: { label: "FCF", color: "var(--chart-4)" },
};

export function RevenueTrend({
  analysis,
  peerAnalysis,
  id = "chart-revenue-trend",
  compact,
}: {
  analysis: Analysis;
  peerAnalysis?: Analysis | null;
  id?: string;
  compact?: boolean;
}) {
  const rev = lineValues(analysis.model.incomeStatement, "Revenue") ?? [];
  const op = lineValues(analysis.model.incomeStatement, "Operating Income") ?? [];
  const ni = lineValues(analysis.model.incomeStatement, "Net Income") ?? [];
  const fcf = computeFcf(analysis.model).fcf;
  const data = analysis.model.periods.map((p, i) => ({
    fy: p.fy,
    revenue: rev[i] ?? null,
    operating: op[i] ?? null,
    net: ni[i] ?? null,
    fcf: fcf[i] ?? null,
    ...(peerAnalysis
      ? {
          peerRevenue:
            lineValues(peerAnalysis.model.incomeStatement, "Revenue")?.[
              peerAnalysis.model.periods.findIndex((pp) => pp.fy === p.fy)
            ] ?? null,
        }
      : {}),
  }));
  return (
    <ChartContainer id={id} config={config} className={compact ? "min-h-[220px]" : "min-h-[300px]"}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 18, left: 6, bottom: 6 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="fy"
            tickLine={false}
            axisLine={false}
            stroke="var(--muted-foreground)"
            tick={{ fontSize: 11 }}
          />
          <YAxis
            tickFormatter={(v: number) => formatMoney(v, "billions")}
            tickLine={false}
            axisLine={false}
            stroke="var(--muted-foreground)"
            tick={{ fontSize: 11 }}
            width={62}
          />
          <Tooltip
            formatter={(v) => (typeof v === "number" ? formatMoney(v, "billions") : String(v))}
            labelFormatter={(l) => `FY${l}`}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line
            type="monotone"
            dataKey="revenue"
            stroke="var(--chart-1)"
            strokeWidth={2.5}
            dot={false}
            name="Revenue"
          />
          <Line
            type="monotone"
            dataKey="operating"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={false}
            name="Operating Income"
          />
          <Line
            type="monotone"
            dataKey="net"
            stroke="var(--chart-3)"
            strokeWidth={2}
            dot={false}
            name="Net Income"
          />
          <Line
            type="monotone"
            dataKey="fcf"
            stroke="var(--chart-4)"
            strokeWidth={2}
            dot={false}
            name="FCF"
          />
          {peerAnalysis ? (
            <Line
              type="monotone"
              dataKey="peerRevenue"
              stroke="var(--chart-1)"
              strokeWidth={2}
              strokeDasharray="4 3"
              dot={false}
              name={`${peerAnalysis.meta.ticker} Revenue`}
            />
          ) : null}
        </LineChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
