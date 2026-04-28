"use client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, ChevronDown, ExternalLink, PlayCircle, Loader2, RotateCcw } from "lucide-react";
import type { Analysis } from "@/lib/analysis";
import { useUiStore } from "@/stores/ui-store";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { motion } from "framer-motion";
import { useState } from "react";

type Verdict = "BUY" | "HOLD" | "SELL" | null;
type Conviction = "Low" | "Medium" | "High" | null;

function parseVerdict(text: string): { verdict: Verdict; conviction: Conviction; rationale: string } {
  const verdictMatch = text.match(/\b(BUY|HOLD|SELL)\b/i);
  const convictionMatch = text.match(/Conviction[\s\S]*?(Low|Medium|High)/i);
  const rationaleMatch = text.match(/Rationale[\s\S]*?\n([\s\S]*?)(?=\n(?:##|###|\*\*12|Sources|What would))/i);
  const verdict = (verdictMatch ? verdictMatch[1].toUpperCase() : null) as Verdict;
  const conviction = (convictionMatch ? convictionMatch[1] : null) as Conviction;
  const rationale = rationaleMatch ? rationaleMatch[1].trim() : "";
  return { verdict, conviction, rationale };
}

export function ThesisCard({ analysis, onRun }: { analysis: Analysis; onRun: () => void }) {
  const { ai, streaming, resetAi } = useUiStore();
  const key = `${analysis.meta.ticker}-${analysis.meta.accession}-thesis`;
  const saved = ai[key];
  const stream = streaming[key];
  const text = stream?.text ?? saved?.text ?? "";
  const [expanded, setExpanded] = useState(false);
  const parsed = parseVerdict(text);

  const onReset = () => {
    window.dispatchEvent(new CustomEvent("ais:stop-thesis"));
    resetAi(key);
    setExpanded(false);
  };

  const verdictColor: Record<string, string> = {
    BUY: "bg-[var(--pos-600)] text-white",
    HOLD: "bg-[var(--warning-600)] text-white",
    SELL: "bg-[var(--neg-600)] text-white",
  };

  return (
    <Card className="overflow-hidden border-[var(--ai-600)]/20 bg-gradient-to-br from-[var(--ai-50)]/40 to-transparent">
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--ai-600)]" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--ai-600)]">AI Investment Thesis</p>
            <p className="text-xs text-muted-foreground">Should you buy, hold, or sell this stock right now? Claude reads every number on this page and gives a verdict with a confidence level plus a 12-month price scenario (bear / base / bull).</p>
          </div>
        </div>
        {stream ? (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            {stream.toolStatus ?? "Thinking…"}
          </div>
        ) : null}
      </CardHeader>
      <CardContent>
        {text.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Run the Investment Thesis analysis to get a Buy/Hold/Sell call with a 12-month scenario band.
            </p>
            <Button onClick={onRun} className="gap-2">
              <PlayCircle className="h-4 w-4" />
              Generate thesis
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              {parsed.verdict ? (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                >
                  <span className={`tabular inline-flex items-center rounded-lg px-4 py-1.5 text-lg font-bold tracking-tight ${verdictColor[parsed.verdict] ?? "bg-muted text-muted-foreground"}`}>
                    {parsed.verdict}
                  </span>
                </motion.div>
              ) : (
                <span className="inline-flex items-center rounded-lg bg-muted px-4 py-1.5 text-lg font-bold text-muted-foreground">
                  parsing…
                </span>
              )}
              {parsed.conviction ? (
                <Badge variant="outline" className="text-xs">
                  {parsed.conviction} conviction
                </Badge>
              ) : null}
              <div className="ml-auto flex items-center gap-1">
                <Button variant="ghost" size="sm" className="gap-1.5" onClick={onRun}>
                  Regenerate
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-muted-foreground"
                  onClick={onReset}
                  title="Clear the thesis and return to the empty state"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              </div>
            </div>
            {parsed.rationale ? (
              <p className="text-sm leading-relaxed text-foreground/90">{parsed.rationale}</p>
            ) : (
              <div className="rounded-lg border border-border bg-card p-3">
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
                    {text.slice(0, 600)}
                  </ReactMarkdown>
                </div>
              </div>
            )}
            <div>
              <button
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-[var(--brand-600)]"
              >
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
                {expanded ? "Hide full thesis" : "View full thesis"}
              </button>
              {expanded ? (
                <div className="mt-3 rounded-lg border border-border bg-card p-4">
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
                      {text}
                    </ReactMarkdown>
                  </div>
                </div>
              ) : null}
            </div>
            {saved?.citations && saved.citations.length > 0 ? (
              <details className="rounded-lg border border-border bg-muted/50 p-3 text-xs">
                <summary className="cursor-pointer select-none font-medium">Sources used ({saved.citations.length})</summary>
                <ul className="mt-2 space-y-1.5">
                  {saved.citations.map((c, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                      <a href={c.url} target="_blank" rel="noreferrer" className="text-[var(--brand-600)] underline break-all">
                        {c.title || c.url}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
