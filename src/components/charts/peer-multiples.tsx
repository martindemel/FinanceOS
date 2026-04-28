"use client";
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import type { Analysis } from "@/lib/analysis";
import { formatMultiple, formatPercent } from "@/lib/format";

const config: ChartConfig = { value: { label: "Multiple", color: "var(--chart-1)" } };

type Row = {
  ticker: string;
  pe: number | null;
  evEbitda: number | null;
  evRevenue: number | null;
  fcfYield: number | null;
  roic: number | null;
  revCagr5: number | null;
};

function rowFor(a: Analysis): Row {
  return {
    ticker: a.meta.ticker,
    pe: a.valuation.trailing.peTtm,
    evEbitda: a.valuation.trailing.evEbitda,
    evRevenue: a.valuation.trailing.evRevenue,
    fcfYield: a.valuation.trailing.fcfYield,
    roic: a.ratios.summary.roicLatest,
    revCagr5: a.ratios.summary.revenueCAGR5,
  };
}

type Metric = keyof Omit<Row, "ticker">;

function metricLabel(m: Metric): string {
  return (
    {
      pe: "P/E",
      evEbitda: "EV/EBITDA",
      evRevenue: "EV/Revenue",
      fcfYield: "FCF yield",
      roic: "ROIC",
      revCagr5: "Revenue CAGR 5y",
    } as const
  )[m];
}

function isPercent(m: Metric): boolean {
  return m === "fcfYield" || m === "roic" || m === "revCagr5";
}

export function PeerMultiples({
  analysis,
  peers,
  metric,
  id,
}: {
  analysis: Analysis;
  peers: Analysis[];
  metric: Metric;
  id?: string;
}) {
  const rows = [rowFor(analysis), ...peers.map(rowFor)];
  const data = rows.map((r) => ({
    ticker: r.ticker,
    value: isPercent(metric) ? (r[metric] !== null ? r[metric]! * 100 : null) : r[metric],
  }));
  return (
    <ChartContainer id={id ?? `chart-peer-${metric}`} config={config} className="min-h-[200px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 6, right: 12, left: 10, bottom: 6 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={(v: number) =>
              isPercent(metric) ? `${v.toFixed(1)}%` : `${v.toFixed(1)}×`
            }
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 10 }}
          />
          <YAxis type="category" dataKey="ticker" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={60} />
          <Tooltip
            formatter={(v) =>
              typeof v === "number"
                ? isPercent(metric)
                  ? formatPercent(v / 100, 1)
                  : formatMultiple(v)
                : String(v)
            }
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} name={metricLabel(metric)}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.ticker === analysis.meta.ticker ? "var(--brand-600)" : "var(--chart-2)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
