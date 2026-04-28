"use client";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Analysis } from "@/lib/analysis";
import { useUiStore } from "@/stores/ui-store";

const STEPS = [
  { id: "yoy", label: "YoY Drivers", file: "01_yoy_drivers.md" },
  { id: "story", label: "The Story", file: "02_story.md" },
  { id: "risks", label: "Risks & Outlook (web_search enabled)", file: "03_risks.md" },
  { id: "valuation", label: "Valuation Read", file: "04_valuation.md" },
  { id: "quality", label: "Quality of Earnings", file: "05_quality.md" },
  { id: "thesis", label: "Investment Thesis (web_search enabled)", file: "06_thesis.md" },
] as const;

export function PromptsPanel({
  analysis,
  prompts,
}: {
  analysis: Analysis;
  prompts: Record<string, { label: string; body: string; file: string; tools: boolean; maxTokens: number }>;
}) {
  const { ai } = useUiStore();
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const total = Object.values(ai)
    .filter((v) => v.ticker === analysis.meta.ticker && v.accession === analysis.meta.accession)
    .reduce(
      (acc, v) => {
        acc.in += v.usage?.input_tokens ?? 0;
        acc.out += v.usage?.output_tokens ?? 0;
        acc.cost += v.usage?.cost_estimate_usd ?? 0;
        return acc;
      },
      { in: 0, out: 0, cost: 0 },
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Prompts & models used (audit trail)</CardTitle>
        <p className="text-xs text-muted-foreground">
          Model: <span className="font-mono">{process.env.NEXT_PUBLIC_AI_LLM_MODEL ?? "claude-sonnet-4-6"}</span>{" "}
          · Cumulative tokens (in/out): <span className="tabular font-mono">{total.in}/{total.out}</span> · Cost:{" "}
          <span className="tabular font-mono">${total.cost.toFixed(4)}</span>
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {STEPS.map((s) => {
          const key = `${analysis.meta.ticker}-${analysis.meta.accession}-${s.id}`;
          const run = ai[key];
          const prompt = prompts[s.id];
          const open = openIds[s.id] ?? false;
          return (
            <Collapsible key={s.id} open={open} onOpenChange={(v) => setOpenIds((o) => ({ ...o, [s.id]: v }))}>
              <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md border border-border bg-card p-3 text-left text-sm hover:bg-muted">
                <div className="flex items-center gap-2">
                  {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="font-medium">{s.label}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{s.file}</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[10px] text-muted-foreground">
                  <span>max tokens {prompt.maxTokens}</span>
                  {run ? (
                    <span>
                      {run.usage?.input_tokens ?? 0} in · {run.usage?.output_tokens ?? 0} out · ${run.usage?.cost_estimate_usd?.toFixed(4) ?? "0"}
                    </span>
                  ) : (
                    <span className="italic">not run yet</span>
                  )}
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <pre className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-muted/50 p-3 font-mono text-[11px]">
{prompt.body}
                </pre>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </CardContent>
    </Card>
  );
}
