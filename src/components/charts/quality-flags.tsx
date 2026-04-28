"use client";
import type { Analysis } from "@/lib/analysis";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";

export function QualityFlagsGrid({
  analysis,
  id = "chart-quality-flags",
}: {
  analysis: Analysis;
  id?: string;
}) {
  return (
    <div id={id} className="grid gap-3 md:grid-cols-2">
      {analysis.quality.map((f) => {
        const Icon =
          f.severity === "concern" ? ShieldAlert : f.severity === "watch" ? AlertTriangle : f.id === "no-flags" ? CheckCircle2 : Info;
        const tone =
          f.severity === "concern"
            ? "text-[var(--neg-600)] border-[var(--neg-600)]/40 bg-[var(--neg-50)]"
            : f.severity === "watch"
              ? "text-[var(--warning-600)] border-[var(--warning-600)]/40 bg-[var(--warning-600)]/10"
              : f.id === "no-flags"
                ? "text-[var(--pos-600)] border-[var(--pos-600)]/40 bg-[var(--pos-50)]"
                : "text-muted-foreground border-border bg-muted";
        return (
          <div key={f.id} className={`rounded-lg border p-3 ${tone}`}>
            <div className="flex items-start gap-2">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="text-sm font-medium">{f.title}</p>
                <p className="mt-1 text-xs opacity-90">{f.description}</p>
                <p className="mt-1 text-[10px] font-mono tabular opacity-70">{f.evidence}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
