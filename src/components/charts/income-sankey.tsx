"use client";
import { Sankey, Tooltip, ResponsiveContainer, Layer, Rectangle } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import type { Analysis } from "@/lib/analysis";
import { values as lineValues } from "@/lib/xbrl";
import { formatMoney } from "@/lib/format";

const config: ChartConfig = {
  value: { label: "Value", color: "var(--chart-1)" },
};

type Kind = "revenue" | "cost" | "profit" | "opex" | "op" | "tax" | "net" | "nonop";

type SankeyNode = { name: string; kind: Kind };
type SankeyLink = { source: number; target: number; value: number };

const KIND_COLOR: Record<Kind, string> = {
  revenue: "var(--chart-1)",
  cost: "var(--neg-600)",
  profit: "var(--brand-600)",
  opex: "var(--neg-500, var(--chart-3))",
  op: "var(--brand-700)",
  tax: "var(--neg-700, var(--neg-600))",
  net: "var(--pos-600)",
  nonop: "var(--chart-4)",
};

const MIN_FRACTION = 0.005;

export function IncomeSankey({
  analysis,
  id = "chart-income-sankey",
}: {
  analysis: Analysis;
  id?: string;
}) {
  const i = analysis.model.periods.length - 1;
  const inc = analysis.model.incomeStatement;
  const rev = lineValues(inc, "Revenue")?.[i] ?? 0;
  const cogs = lineValues(inc, "Cost of Revenue")?.[i] ?? 0;
  const grossRaw = lineValues(inc, "Gross Profit")?.[i];
  const gross = grossRaw ?? rev - cogs;
  const rd = lineValues(inc, "Research & Development")?.[i] ?? null;
  const sm = lineValues(inc, "Sales & Marketing")?.[i] ?? null;
  const ga = lineValues(inc, "General & Administrative")?.[i] ?? null;
  const sga = lineValues(inc, "Selling, General & Administrative")?.[i] ?? null;
  const op = lineValues(inc, "Operating Income")?.[i] ?? 0;
  const tax = lineValues(inc, "Income Tax Expense")?.[i] ?? 0;
  const ni = lineValues(inc, "Net Income")?.[i] ?? 0;

  if (!rev || rev <= 0) {
    return (
      <div className="flex min-h-[360px] items-center justify-center text-sm text-muted-foreground">
        Revenue unavailable — cannot build Sankey flow.
      </div>
    );
  }

  const nodes: SankeyNode[] = [];
  const links: SankeyLink[] = [];
  const addNode = (n: SankeyNode) => {
    nodes.push(n);
    return nodes.length - 1;
  };

  const iRev = addNode({ name: "Revenue", kind: "revenue" });
  const iCogs = addNode({ name: "Cost of Revenue", kind: "cost" });
  const iGross = addNode({ name: "Gross Profit", kind: "profit" });

  links.push({ source: iRev, target: iCogs, value: Math.max(cogs, 0) });
  links.push({ source: iRev, target: iGross, value: Math.max(gross, 0) });

  const opexItems: { label: string; value: number }[] = [];
  if (rd !== null && rd > 0) opexItems.push({ label: "R&D", value: rd });
  if (sm !== null && sm > 0) opexItems.push({ label: "Sales & Marketing", value: sm });
  if (ga !== null && ga > 0) opexItems.push({ label: "General & Admin", value: ga });
  if (sm === null && ga === null && sga !== null && sga > 0) {
    opexItems.push({ label: "SG&A", value: sga });
  }

  const opexSum = opexItems.reduce((s, x) => s + x.value, 0);
  const otherOpex = gross - opexSum - op;
  if (otherOpex > MIN_FRACTION * rev) {
    opexItems.push({ label: "Other OpEx", value: otherOpex });
  }

  const iOp = addNode({ name: "Operating Income", kind: "op" });
  for (const item of opexItems) {
    const idx = addNode({ name: item.label, kind: "opex" });
    links.push({ source: iGross, target: idx, value: item.value });
  }
  links.push({ source: iGross, target: iOp, value: Math.max(op, 0) });

  const iTax = addNode({ name: "Taxes", kind: "tax" });
  const iNet = addNode({ name: "Net Income", kind: "net" });
  const taxAbs = Math.max(Math.abs(tax), 0);
  const nonopGap = op - taxAbs - ni;

  links.push({ source: iOp, target: iTax, value: taxAbs });

  if (nonopGap > MIN_FRACTION * rev) {
    const iOther = addNode({ name: "Non-op expense", kind: "nonop" });
    links.push({ source: iOp, target: iOther, value: nonopGap });
    links.push({ source: iOp, target: iNet, value: Math.max(ni, 0) });
  } else if (nonopGap < -MIN_FRACTION * rev) {
    const iNonop = addNode({ name: "Non-op income", kind: "nonop" });
    const fromOp = Math.max(op - taxAbs, 0);
    links.push({ source: iOp, target: iNet, value: fromOp });
    links.push({ source: iNonop, target: iNet, value: -nonopGap });
  } else {
    links.push({ source: iOp, target: iNet, value: Math.max(ni, 0) });
  }

  const data = { nodes, links };

  return (
    <ChartContainer id={id} config={config} className="min-h-[420px] h-[420px]">
      <ResponsiveContainer width="100%" height="100%">
        <Sankey
          data={data}
          nodePadding={24}
          nodeWidth={12}
          linkCurvature={0.5}
          iterations={64}
          margin={{ top: 10, right: 140, bottom: 10, left: 10 }}
          node={<SankeyNodeShape />}
          link={{ stroke: "var(--border)", fill: "var(--chart-1)", fillOpacity: 0.18 }}
        >
          <Tooltip
            formatter={(v) => (typeof v === "number" ? formatMoney(v, "billions") : String(v))}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
        </Sankey>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

function SankeyNodeShape(props: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
  payload?: { name?: string; value?: number; kind?: Kind };
  containerWidth?: number;
}) {
  const { x = 0, y = 0, width = 0, height = 0, index = 0, payload, containerWidth = 0 } = props;
  const kind = (payload?.kind ?? "opex") as Kind;
  const color = KIND_COLOR[kind] ?? "var(--chart-1)";
  const isRight = x + width > containerWidth - 160;
  const label = payload?.name ?? "";
  const value = payload?.value ?? 0;
  return (
    <Layer key={`sankey-node-${index}`}>
      <Rectangle x={x} y={y} width={width} height={height} fill={color} fillOpacity={0.95} />
      <text
        textAnchor={isRight ? "start" : "end"}
        x={isRight ? x + width + 6 : x - 6}
        y={y + height / 2}
        fontSize={11}
        fill="var(--foreground)"
        dominantBaseline="middle"
      >
        {label}
      </text>
      <text
        textAnchor={isRight ? "start" : "end"}
        x={isRight ? x + width + 6 : x - 6}
        y={y + height / 2 + 13}
        fontSize={10}
        fill="var(--muted-foreground)"
        dominantBaseline="middle"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {formatMoney(value, "billions")}
      </text>
    </Layer>
  );
}
