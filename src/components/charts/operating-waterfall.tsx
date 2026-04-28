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
  ReferenceLine,
} from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import type { Analysis } from "@/lib/analysis";
import { values as lineValues } from "@/lib/xbrl";
import { formatMoney } from "@/lib/format";

const config: ChartConfig = {
  value: { label: "Value", color: "var(--chart-1)" },
};

type WaterfallItem = { name: string; start: number; value: number; kind: "start" | "positive" | "negative" | "subtotal" };

export function OperatingWaterfall({
  analysis,
  id = "chart-operating-waterfall",
}: {
  analysis: Analysis;
  id?: string;
}) {
  const i = analysis.model.periods.length - 1;
  const rev = lineValues(analysis.model.incomeStatement, "Revenue")?.[i] ?? 0;
  const cogs = lineValues(analysis.model.incomeStatement, "Cost of Revenue")?.[i] ?? null;
  const gross = lineValues(analysis.model.incomeStatement, "Gross Profit")?.[i] ?? null;
  const rd = lineValues(analysis.model.incomeStatement, "Research & Development")?.[i] ?? null;
  const sm = lineValues(analysis.model.incomeStatement, "Sales & Marketing")?.[i] ?? null;
  const ga = lineValues(analysis.model.incomeStatement, "General & Administrative")?.[i] ?? null;
  const sga = lineValues(analysis.model.incomeStatement, "Selling, General & Administrative")?.[i] ?? null;
  const op = lineValues(analysis.model.incomeStatement, "Operating Income")?.[i] ?? null;

  const items: WaterfallItem[] = [];
  items.push({ name: "Revenue", start: 0, value: rev, kind: "start" });
  if (cogs !== null) {
    items.push({ name: "COGS", start: rev - cogs, value: -cogs, kind: "negative" });
    items.push({ name: "Gross", start: 0, value: gross ?? rev - cogs, kind: "subtotal" });
  }
  const g = gross ?? rev - (cogs ?? 0);
  if (rd !== null) items.push({ name: "R&D", start: g - rd, value: -rd, kind: "negative" });
  let cursor = g - (rd ?? 0);
  if (sm !== null) {
    items.push({ name: "S&M", start: cursor - sm, value: -sm, kind: "negative" });
    cursor -= sm;
  }
  if (ga !== null) {
    items.push({ name: "G&A", start: cursor - ga, value: -ga, kind: "negative" });
    cursor -= ga;
  }
  if (sm === null && ga === null && sga !== null) {
    items.push({ name: "SG&A", start: cursor - sga, value: -sga, kind: "negative" });
    cursor -= sga;
  }
  items.push({ name: "Op Inc", start: 0, value: op ?? cursor, kind: "subtotal" });

  return (
    <ChartContainer id={id} config={config} className="min-h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items} margin={{ top: 8, right: 18, left: 6, bottom: 6 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} interval={0} />
          <YAxis
            tickFormatter={(v: number) => formatMoney(v, "billions")}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11 }}
            width={60}
          />
          <Tooltip
            formatter={(v) =>
              typeof v === "number" ? formatMoney(Math.abs(v), "billions") : String(v)
            }
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <ReferenceLine y={0} stroke="var(--border)" />
          <Bar dataKey="start" stackId="a" fill="transparent" />
          <Bar dataKey="value" stackId="a" radius={[4, 4, 4, 4]}>
            {items.map((it, idx) => (
              <Cell
                key={idx}
                fill={
                  it.kind === "start"
                    ? "var(--chart-1)"
                    : it.kind === "subtotal"
                      ? "var(--brand-700)"
                      : it.kind === "positive"
                        ? "var(--pos-600)"
                        : "var(--neg-600)"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
