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
  Line,
  ComposedChart,
} from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import type { Analysis } from "@/lib/analysis";
import { formatMoney } from "@/lib/format";

const config: ChartConfig = {
  capex: { label: "CapEx", color: "var(--chart-1)" },
  rd: { label: "R&D", color: "var(--chart-2)" },
  buybacks: { label: "Buybacks", color: "var(--chart-3)" },
  dividends: { label: "Dividends", color: "var(--chart-4)" },
  acquisitions: { label: "M&A", color: "var(--chart-5)" },
  ocf: { label: "OCF", color: "var(--brand-700)" },
};

export function CapitalAllocationChart({
  analysis,
  id = "chart-capital-allocation",
}: {
  analysis: Analysis;
  id?: string;
}) {
  const data = analysis.capital.byYear.map((y) => ({
    fy: y.year,
    capex: y.capex ?? 0,
    rd: y.rd ?? 0,
    buybacks: y.buybacks ?? 0,
    dividends: y.dividends ?? 0,
    acquisitions: y.acquisitions ?? 0,
    ocf: y.ocf ?? 0,
  }));
  return (
    <ChartContainer id={id} config={config} className="min-h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 18, left: 6, bottom: 6 }}>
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
          <Bar dataKey="capex" stackId="a" fill="var(--chart-1)" name="CapEx" />
          <Bar dataKey="rd" stackId="a" fill="var(--chart-2)" name="R&D" />
          <Bar dataKey="buybacks" stackId="a" fill="var(--chart-3)" name="Buybacks" />
          <Bar dataKey="dividends" stackId="a" fill="var(--chart-4)" name="Dividends" />
          <Bar dataKey="acquisitions" stackId="a" fill="var(--chart-5)" name="M&A" />
          <Line
            type="monotone"
            dataKey="ocf"
            stroke="var(--brand-700)"
            strokeWidth={2}
            dot={{ r: 2 }}
            name="OCF"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
