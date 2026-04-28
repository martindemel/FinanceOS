"use client";
import { cn } from "@/lib/utils";
import {
  formatMoney,
  formatPercent,
  formatDelta,
  formatNumber,
  formatMultiple,
  formatRatio,
  type Unit,
} from "@/lib/format";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

type NumProps = {
  value: number | null | undefined;
  kind?: "money" | "percent" | "number" | "multiple" | "ratio";
  unit?: Unit;
  digits?: number;
  className?: string;
};

export function Num({ value, kind = "number", unit = "billions", digits, className }: NumProps) {
  let text = "—";
  if (kind === "money") text = formatMoney(value, unit);
  else if (kind === "percent") text = formatPercent(value, digits ?? 1);
  else if (kind === "multiple") text = formatMultiple(value);
  else if (kind === "ratio") text = formatRatio(value, digits ?? 2);
  else text = formatNumber(value, digits ?? 0);
  return (
    <span className={cn("tabular font-mono tracking-tight", className)}>{text}</span>
  );
}

export function Delta({
  current,
  previous,
  kind = "pct",
  className,
}: {
  current: number | null | undefined;
  previous: number | null | undefined;
  kind?: "pct" | "abs";
  className?: string;
}) {
  const { pct, abs, sign } = formatDelta(current, previous);
  const colorClass =
    sign === "pos"
      ? "text-[var(--pos-600)]"
      : sign === "neg"
        ? "text-[var(--neg-600)]"
        : "text-muted-foreground";
  const Arrow = sign === "pos" ? ArrowUp : sign === "neg" ? ArrowDown : Minus;
  const text =
    pct === null || abs === null
      ? "—"
      : kind === "abs"
        ? formatMoney(abs, "billions")
        : `${pct >= 0 ? "+" : ""}${(pct * 100).toFixed(1)}%`;
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-0.5 font-mono text-xs",
        colorClass,
        className,
      )}
    >
      <Arrow className="h-3 w-3" strokeWidth={2.5} />
      {text}
    </span>
  );
}

export function Pct({
  value,
  digits = 1,
  className,
  coloured,
}: {
  value: number | null | undefined;
  digits?: number;
  className?: string;
  coloured?: boolean;
}) {
  const colour =
    coloured && value !== null && value !== undefined
      ? value > 0
        ? "text-[var(--pos-600)]"
        : value < 0
          ? "text-[var(--neg-600)]"
          : "text-muted-foreground"
      : "";
  return (
    <span className={cn("tabular font-mono", colour, className)}>
      {formatPercent(value, digits)}
    </span>
  );
}
