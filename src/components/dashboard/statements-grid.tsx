"use client";
import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import type { Analysis } from "@/lib/analysis";
import type { LineItem, Statement } from "@/lib/xbrl";
import { useUiStore } from "@/stores/ui-store";
import { formatMoney, formatPercent, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type RowKind = "money" | "per-share" | "shares";

function rowKind(label: string): RowKind {
  if (label.startsWith("EPS")) return "per-share";
  if (label.includes("Shares")) return "shares";
  return "money";
}

function formatCell(
  v: number | null,
  kind: RowKind,
  unit: "usd" | "billions" | "millions",
  variant: "raw" | "common",
): string {
  if (v === null) return "—";
  if (variant === "common") return formatPercent(v, 1);
  if (kind === "per-share") return `$${v.toFixed(2)}`;
  if (kind === "shares") {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    return formatNumber(v, 0);
  }
  return formatMoney(v, unit);
}

function commonSize(stmt: Statement, anchorLabel: string): (number | null)[][] {
  const anchor = stmt.lineItems.find((l) => l.label === anchorLabel);
  if (!anchor) return stmt.lineItems.map((l) => l.values);
  return stmt.lineItems.map((li) =>
    li.values.map((v, i) => {
      const a = anchor.values[i];
      if (v === null || a === null || a === 0) return null;
      return v / a;
    }),
  );
}

export function StatementsGrid({ analysis }: { analysis: Analysis }) {
  const { unit } = useUiStore();
  const [variant, setVariant] = useState<"raw" | "common">("raw");

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div className="flex-1 pr-4">
          <CardTitle className="text-sm">Financial statements — 10-year</CardTitle>
          <CardDescription className="mt-1">
            The three official scorecards every public company must publish. Income Statement = what came in vs went out over the year (profit or loss). Balance Sheet = what the company owns vs owes on one specific day. Cash Flow = actual cash moving in and out. Common-size view shows each line as a % so you can compare years apples-to-apples.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => setVariant((v) => (v === "raw" ? "common" : "raw"))}>
          {variant === "raw" ? "Show common-size" : "Show raw $"}
        </Button>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="income">
          <TabsList>
            <TabsTrigger value="income">Income Statement</TabsTrigger>
            <TabsTrigger value="balance">Balance Sheet</TabsTrigger>
            <TabsTrigger value="cash">Cash Flow</TabsTrigger>
          </TabsList>
          <p className="mt-2 text-[11px] italic text-muted-foreground">
            Income = profit over the year · Balance = snapshot of owns vs owes · Cash Flow = real cash movement.
          </p>
          <TabsContent value="income" className="mt-3">
            <StatementTable
              stmt={analysis.model.incomeStatement}
              periods={analysis.model.periods}
              unit={unit}
              variant={variant}
              anchor="Revenue"
            />
          </TabsContent>
          <TabsContent value="balance" className="mt-3">
            <StatementTable
              stmt={analysis.model.balanceSheet}
              periods={analysis.model.periods}
              unit={unit}
              variant={variant}
              anchor="Total Assets"
            />
          </TabsContent>
          <TabsContent value="cash" className="mt-3">
            <StatementTable
              stmt={analysis.model.cashFlow}
              periods={analysis.model.periods}
              unit={unit}
              variant={variant}
              anchor="Operating Cash Flow"
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function StatementTable({
  stmt,
  periods,
  unit,
  variant,
  anchor,
}: {
  stmt: Statement;
  periods: Analysis["model"]["periods"];
  unit: "usd" | "billions" | "millions";
  variant: "raw" | "common";
  anchor: string;
}) {
  const displayValues = useMemo(
    () => (variant === "common" ? commonSize(stmt, anchor) : stmt.lineItems.map((l) => l.values)),
    [stmt, variant, anchor],
  );

  function copyCell(v: number | null) {
    if (v === null) return;
    navigator.clipboard.writeText(String(v));
    toast.success("Copied", { description: String(v) });
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="sticky left-0 bg-background p-2 font-medium">Line item</th>
            {periods.map((p) => (
              <th key={p.fy} className="p-2 text-right font-medium tabular font-mono">
                FY{p.fy}
              </th>
            ))}
            <th className="p-2 text-right font-medium">YoY $</th>
            <th className="p-2 text-right font-medium">YoY %</th>
          </tr>
        </thead>
        <tbody>
          {stmt.lineItems.map((li: LineItem, idx) => {
            const vals = displayValues[idx];
            const last = vals[vals.length - 1];
            const prev = vals[vals.length - 2];
            const yoyAbs = last !== null && prev !== null ? last - prev : null;
            const yoyPct = last !== null && prev !== null && prev !== 0 ? (last - prev) / Math.abs(prev) : null;
            const bold = li.isSubtotal || li.isTotal;
            const tone =
              yoyPct === null
                ? ""
                : yoyPct > 0.0005
                  ? "text-[var(--pos-600)]"
                  : yoyPct < -0.0005
                    ? "text-[var(--neg-600)]"
                    : "";
            return (
              <tr
                key={li.label}
                className={cn(
                  "border-b border-border last:border-b-0 hover:bg-muted/50",
                  bold && "font-semibold bg-muted/30",
                )}
              >
                <td className="sticky left-0 whitespace-nowrap bg-inherit p-2">
                  {li.label}
                  {li.missing ? (
                    <span className="ml-2 rounded bg-[var(--warning-600)]/15 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[var(--warning-600)]">
                      missing
                    </span>
                  ) : null}
                </td>
                {vals.map((v, i) => (
                  <td
                    key={i}
                    className="tabular cursor-pointer p-2 text-right font-mono"
                    onClick={() => copyCell(v)}
                    title={v !== null ? String(v) : "missing"}
                  >
                    {formatCell(v, rowKind(li.label), unit, variant)}
                  </td>
                ))}
                <td className={cn("tabular p-2 text-right font-mono", tone)}>
                  {formatCell(yoyAbs, rowKind(li.label), unit, variant)}
                </td>
                <td className={cn("tabular p-2 text-right font-mono", tone)}>
                  {yoyPct !== null ? `${yoyPct >= 0 ? "+" : ""}${(yoyPct * 100).toFixed(1)}%` : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
