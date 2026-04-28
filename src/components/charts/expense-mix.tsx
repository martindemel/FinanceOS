"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import type { Analysis } from "@/lib/analysis";
import { values as lineValues } from "@/lib/xbrl";
import { formatMoney } from "@/lib/format";

const config: ChartConfig = {
  rd: { label: "R&D", color: "var(--chart-1)" },
  sm: { label: "S&M", color: "var(--chart-2)" },
  ga: { label: "G&A", color: "var(--chart-3)" },
  sga: { label: "SG&A", color: "var(--chart-4)" },
};

export function ExpenseMix({ analysis, id = "chart-expense-mix" }: { analysis: Analysis; id?: string }) {
  const rd = lineValues(analysis.model.incomeStatement, "Research & Development") ?? [];
  const sm = lineValues(analysis.model.incomeStatement, "Sales & Marketing") ?? [];
  const ga = lineValues(analysis.model.incomeStatement, "General & Administrative") ?? [];
  const sga = lineValues(analysis.model.incomeStatement, "Selling, General & Administrative") ?? [];
  const data = analysis.model.periods.map((p, i) => ({
    fy: p.fy,
    rd: rd[i] ?? null,
    sm: sm[i] ?? null,
    ga: ga[i] ?? null,
    sga: sga[i] ?? null,
  }));
  const hasSm = sm.some((v) => v !== null);
  const hasGa = ga.some((v) => v !== null);
  const hasSga = sga.some((v) => v !== null);
  return (
    <ChartContainer id={id} config={config} className="min-h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 18, left: 6, bottom: 6 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="fy" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
          <YAxis
            tickFormatter={(v: number) => formatMoney(v, "billions")}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11 }}
            width={60}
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
          <Bar dataKey="rd" fill="var(--chart-1)" stackId="a" name="R&D" radius={[3, 3, 0, 0]} />
          {hasSm ? <Bar dataKey="sm" fill="var(--chart-2)" stackId="a" name="S&M" /> : null}
          {hasGa ? <Bar dataKey="ga" fill="var(--chart-3)" stackId="a" name="G&A" /> : null}
          {!hasSm && !hasGa && hasSga ? (
            <Bar dataKey="sga" fill="var(--chart-4)" stackId="a" name="SG&A" />
          ) : null}
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
