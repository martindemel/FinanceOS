"use client";
import type { Analysis } from "@/lib/analysis";
import { formatMultiple } from "@/lib/format";

type Entry = { label: string; key: "pe" | "evEbitda" | "pFcf" | "evRevenue"; current: number | null };

export function MultiplesBand({
  analysis,
  id = "chart-multiples-band",
}: {
  analysis: Analysis;
  id?: string;
}) {
  const bands = analysis.valuation.historicalBands;
  const tr = analysis.valuation.trailing;
  const entries: Entry[] = [
    { label: "P/E", key: "pe", current: tr.peTtm },
    { label: "EV/EBITDA", key: "evEbitda", current: tr.evEbitda },
    { label: "EV/Revenue", key: "evRevenue", current: tr.evRevenue },
    { label: "P/FCF", key: "pFcf", current: tr.pFcf },
  ];
  return (
    <div id={id} className="space-y-3">
      {entries.map((e) => {
        const b = bands[e.key];
        if (!b || e.current === null) {
          return (
            <div key={e.key} className="rounded-md border border-border bg-card p-3 text-xs text-muted-foreground">
              {e.label}: insufficient history
            </div>
          );
        }
        const range = Math.max(b.max - b.min, 0.0001);
        const pos = Math.min(1, Math.max(0, (e.current - b.min) / range));
        const medianPos = Math.min(1, Math.max(0, (b.median - b.min) / range));
        return (
          <div key={e.key} className="rounded-md border border-border bg-card p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-sm font-medium">{e.label}</span>
              <span className="tabular font-mono text-sm">{formatMultiple(e.current)}</span>
            </div>
            <div className="relative h-6 rounded-full bg-muted">
              <div className="absolute inset-y-0 left-0 right-0 rounded-full bg-gradient-to-r from-[var(--pos-50)] via-[var(--brand-100)] to-[var(--neg-50)]" />
              <div
                className="absolute top-0 h-6 w-0.5 bg-muted-foreground"
                style={{ left: `${medianPos * 100}%` }}
                title={`Median ${formatMultiple(b.median)}`}
              />
              <div
                className="absolute -top-1 h-8 w-2.5 -translate-x-1/2 rounded-sm border-2 border-background bg-[var(--brand-600)] shadow"
                style={{ left: `${pos * 100}%` }}
                title={`Current ${formatMultiple(e.current)}`}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground tabular font-mono">
              <span>{formatMultiple(b.min)}</span>
              <span className="text-muted-foreground/80">median {formatMultiple(b.median)}</span>
              <span>{formatMultiple(b.max)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
