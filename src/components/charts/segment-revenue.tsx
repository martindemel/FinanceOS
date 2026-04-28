"use client";
import type { Analysis } from "@/lib/analysis";
import { Info } from "lucide-react";

export function SegmentRevenue({ analysis, id = "chart-segment-revenue" }: { analysis: Analysis; id?: string }) {
  const s = analysis.model.segments;
  if (!s || s.length === 0) {
    return (
      <div
        id={id}
        className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card/50 p-6 text-center text-sm text-muted-foreground"
      >
        <Info className="h-5 w-5" />
        <p className="font-medium text-foreground">Segment data not tagged</p>
        <p className="max-w-sm text-xs">
          This filer does not disclose segment revenues via the XBRL
          StatementBusinessSegmentsAxis. See Item 1 / Note on Segment Information
          in the 10-K for the narrative breakdown.
        </p>
      </div>
    );
  }
  return (
    <div id={id} className="space-y-2 text-sm">
      {s.map((seg) => (
        <div key={seg.name} className="flex items-center justify-between rounded-md border border-border bg-card p-2">
          <span>{seg.name}</span>
          <span className="tabular font-mono text-muted-foreground">
            {seg.values.filter((v) => v !== null).length} periods
          </span>
        </div>
      ))}
    </div>
  );
}
