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
import { formatMoney } from "@/lib/format";

const config: ChartConfig = {
  value: { label: "Value", color: "var(--chart-2)" },
};

type WF = { name: string; start: number; value: number; kind: "start" | "pos" | "neg" | "sub" };

export function FcfBridge({ analysis, id = "chart-fcf-bridge" }: { analysis: Analysis; id?: string }) {
  const bridge = analysis.fcfBridge;
  if (!bridge) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-muted-foreground">
        FCF bridge unavailable — missing cash flow concepts.
      </div>
    );
  }
  const ni = bridge.netIncome ?? 0;
  const da = bridge.depreciationAmortization ?? 0;
  const sbc = bridge.stockBasedComp ?? 0;
  const wc = bridge.changeInWorkingCapital ?? 0;
  const capex = bridge.capex ?? 0;
  const fcf = bridge.fcf ?? 0;
  const items: WF[] = [
    { name: "Net Income", start: 0, value: ni, kind: "start" },
    { name: "+ D&A", start: ni, value: da, kind: da >= 0 ? "pos" : "neg" },
    { name: "+ SBC", start: ni + da, value: sbc, kind: sbc >= 0 ? "pos" : "neg" },
    { name: "± ΔWC", start: ni + da + sbc, value: wc, kind: wc >= 0 ? "pos" : "neg" },
    { name: "OCF", start: 0, value: bridge.ocf ?? ni + da + sbc + wc, kind: "sub" },
    { name: "− CapEx", start: (bridge.ocf ?? 0) - capex, value: -capex, kind: "neg" },
    { name: "FCF", start: 0, value: fcf, kind: "sub" },
  ];

  return (
    <ChartContainer id={id} config={config} className="min-h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items} margin={{ top: 8, right: 12, left: 6, bottom: 6 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
          <YAxis
            tickFormatter={(v: number) => formatMoney(v, "billions")}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11 }}
            width={60}
          />
          <Tooltip
            formatter={(v) => (typeof v === "number" ? formatMoney(Math.abs(v), "billions") : String(v))}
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
                    : it.kind === "sub"
                      ? "var(--brand-700)"
                      : it.kind === "pos"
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
