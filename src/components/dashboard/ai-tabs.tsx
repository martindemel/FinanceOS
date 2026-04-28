"use client";

import { useEffect, useRef, useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Sparkles, RotateCcw, StopCircle, PlayCircle, ExternalLink, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { toast } from "sonner";
import { useUiStore } from "@/stores/ui-store";
import type { Analysis } from "@/lib/analysis";
import { motion, AnimatePresence } from "framer-motion";

type StepMeta = { id: "yoy" | "story" | "risks" | "valuation" | "quality" | "thesis"; label: string; short: string };

const STEPS: StepMeta[] = [
  { id: "story", label: "The Story", short: "Story" },
  { id: "yoy", label: "YoY Drivers", short: "YoY" },
  { id: "risks", label: "Risks & Outlook", short: "Risks" },
  { id: "valuation", label: "Valuation Read", short: "Valuation" },
  { id: "quality", label: "Quality of Earnings", short: "Quality" },
  { id: "thesis", label: "Investment Thesis", short: "Thesis" },
];

const STEP_DESCRIPTIONS: Record<StepMeta["id"], string> = {
  story: "The overall narrative of this fiscal year in a few paragraphs — TLDR bullets, a Bottom-Line-Up-Front sentence, then the story arc.",
  yoy: "The 5–7 biggest year-over-year changes that mattered — what drove revenue up, what squeezed margins, which line items shifted the most.",
  risks: "Forward-looking risks, from the filing and fresh web search — what could break the story over the next 12 months.",
  valuation: "Is the stock cheap, fair, or expensive? Reads across the multiples, DCF, and reverse-DCF and gives you one clear call.",
  quality: "Trust check on the reported earnings — does accounting profit match cash, is dilution heavy, are taxes normal, any red flags?",
  thesis: "The final Buy / Hold / Sell call with a confidence level and a 12-month bear/base/bull price scenario.",
};

export function AiTabs({ analysis }: { analysis: Analysis }) {
  const { ai, saveAi, streaming, setStreaming, clearStreaming } = useUiStore();
  const controllers = useRef<Record<string, AbortController>>({});
  const [active, setActive] = useState<StepMeta["id"]>("story");

  const keyFor = (step: string) => `${analysis.meta.ticker}-${analysis.meta.accession}-${step}`;

  const run = async (step: StepMeta["id"]) => {
    const key = keyFor(step);
    const controller = new AbortController();
    controllers.current[key] = controller;
    setStreaming(key, { text: "", citations: [], toolStatus: undefined });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step, ticker: analysis.meta.ticker, accession: analysis.meta.accession }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const text = await res.text();
        if (res.status === 401) {
          toast.error("Missing API key", {
            description: "ANTHROPIC_API_KEY is not set. Open /setup to configure.",
            action: { label: "Open setup", onClick: () => (window.location.href = "/setup") },
          });
        } else {
          toast.error(`Analysis failed (${res.status})`, { description: text });
        }
        clearStreaming(key);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let accText = "";
      let accCitations: { title: string; url: string; accessed_at: string }[] = [];
      let finalUsage: {
        input_tokens: number;
        output_tokens: number;
        cache_read_tokens: number;
        cache_creation_tokens: number;
        cost_estimate_usd: number;
        duration_ms: number;
      } | undefined;
      let toolsUsed = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const events = buf.split("\n\n");
        buf = events.pop() ?? "";
        for (const evt of events) {
          const lines = evt.split("\n");
          const eventLine = lines.find((l) => l.startsWith("event: "));
          const dataLine = lines.find((l) => l.startsWith("data: "));
          if (!eventLine || !dataLine) continue;
          const eventName = eventLine.slice(7).trim();
          let payload: Record<string, unknown> = {};
          try {
            payload = JSON.parse(dataLine.slice(6));
          } catch {
            continue;
          }
          if (eventName === "text") {
            accText += String(payload.delta ?? "");
            setStreaming(key, { text: accText });
          } else if (eventName === "citations") {
            const cs = payload.citations as typeof accCitations | undefined;
            if (cs) {
              accCitations = cs;
              setStreaming(key, { citations: cs });
            }
          } else if (eventName === "tool_use") {
            toolsUsed = true;
            setStreaming(key, { toolStatus: `Searching the web…` });
          } else if (eventName === "status") {
            setStreaming(key, { toolStatus: String(payload.phase ?? "") });
          } else if (eventName === "error") {
            const code = payload.code as string;
            const status = payload.status as number;
            if (code === "AUTH") {
              toast.error("Anthropic auth failed", {
                description: "Invalid API key. Open /setup to update.",
                action: { label: "Open setup", onClick: () => (window.location.href = "/setup") },
              });
            } else {
              toast.error(`Analysis error${status ? ` (${status})` : ""}`, {
                description: String(payload.message ?? "Unknown error"),
              });
            }
            clearStreaming(key);
            return;
          } else if (eventName === "done") {
            finalUsage = payload.usage as typeof finalUsage;
          }
        }
      }
      // Persist
      saveAi(key, {
        ticker: analysis.meta.ticker,
        accession: analysis.meta.accession,
        step,
        text: accText,
        citations: accCitations,
        usage: finalUsage,
        toolsUsed,
        completedAt: new Date().toISOString(),
      });
      clearStreaming(key);
      toast.success(`${STEPS.find((s) => s.id === step)?.label ?? step} complete`);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        toast.info("Analysis stopped");
      } else {
        toast.error("Analysis failed", { description: (err as Error).message });
      }
      clearStreaming(key);
    } finally {
      delete controllers.current[key];
    }
  };

  const stop = (step: StepMeta["id"]) => {
    const key = keyFor(step);
    controllers.current[key]?.abort();
  };

  const runAll = async () => {
    for (const s of STEPS) {
      if (streaming[keyFor(s.id)]) continue;
      // eslint-disable-next-line no-await-in-loop
      await run(s.id);
    }
  };

  // Wire window CustomEvents dispatched from other components (ThesisCard hero, ⌘K palette).
  useEffect(() => {
    const onRunThesis = () => {
      setActive("thesis");
      if (!streaming[keyFor("thesis")]) void run("thesis");
    };
    const onRunAll = () => {
      void runAll();
    };
    const onStopThesis = () => {
      controllers.current[keyFor("thesis")]?.abort();
    };
    window.addEventListener("ais:run-thesis", onRunThesis);
    window.addEventListener("ais:run-all", onRunAll);
    window.addEventListener("ais:stop-thesis", onStopThesis);
    return () => {
      window.removeEventListener("ais:run-thesis", onRunThesis);
      window.removeEventListener("ais:run-all", onRunAll);
      window.removeEventListener("ais:stop-thesis", onStopThesis);
    };
    // Intentionally depend on streaming so listeners close over the latest "is it already running?"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streaming, analysis.meta.ticker, analysis.meta.accession]);

  useEffect(() => () => Object.values(controllers.current).forEach((c) => c.abort()), []);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 text-[var(--ai-600)]" />
          <div>
            <span className="text-sm font-medium">AI narrative — generated with Claude Sonnet 4.6</span>
            <p className="mt-0.5 max-w-xl text-xs text-muted-foreground">
              Claude turns the raw numbers above into six short written analyses — what changed year-over-year, the story arc, the risks, how the valuation looks, whether earnings are trustworthy, and a final Buy/Hold/Sell thesis. Click a tab, then &ldquo;Run analysis.&rdquo;
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={runAll}>
          Run all 6 analyses
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        <Tabs value={active} onValueChange={(v) => setActive(v as StepMeta["id"])}>
          <TabsList className="w-full justify-start overflow-x-auto">
            {STEPS.map((s, i) => (
              <TabsTrigger key={s.id} value={s.id} className="gap-1.5">
                <span className="font-mono text-[10px] text-muted-foreground">{i + 1}</span>
                {s.short}
              </TabsTrigger>
            ))}
          </TabsList>
          {STEPS.map((s) => {
            const key = keyFor(s.id);
            const stream = streaming[key];
            const saved = ai[key];
            const text = stream?.text ?? saved?.text ?? "";
            const citations = stream?.citations ?? saved?.citations ?? [];
            const isStreaming = Boolean(stream);
            return (
              <TabsContent key={s.id} value={s.id} className="mt-3">
                <p className="mb-2 text-[11px] italic leading-snug text-muted-foreground">
                  {STEP_DESCRIPTIONS[s.id]}
                </p>
                <div className="mb-2 flex items-center gap-2">
                  {!isStreaming ? (
                    <Button variant="default" size="sm" onClick={() => run(s.id)}>
                      <PlayCircle className="mr-1.5 h-4 w-4" />
                      {saved ? "Regenerate" : "Run analysis"}
                    </Button>
                  ) : (
                    <Button variant="destructive" size="sm" onClick={() => stop(s.id)}>
                      <StopCircle className="mr-1.5 h-4 w-4" />
                      Stop
                    </Button>
                  )}
                  {isStreaming ? (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {stream?.toolStatus ?? "Thinking…"}
                    </div>
                  ) : saved?.usage ? (
                    <span className="tabular font-mono text-[10px] text-muted-foreground">
                      {saved.usage.input_tokens} in · {saved.usage.output_tokens} out · {saved.usage.cache_read_tokens} cached · $
                      {saved.usage.cost_estimate_usd.toFixed(4)}
                    </span>
                  ) : null}
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={text.length > 0 ? "content" : "empty"}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2 }}
                  >
                    {text.length > 0 ? (
                      <div className="prose prose-sm max-w-none dark:prose-invert prose-headings:font-semibold prose-p:leading-relaxed prose-p:text-foreground/90">
                        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
                          {text}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <div className="flex min-h-[160px] items-center justify-center rounded-lg border border-dashed border-border bg-card/50 text-sm text-muted-foreground">
                        Click &ldquo;{saved ? "Regenerate" : "Run analysis"}&rdquo; to generate this narrative.
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
                {citations.length > 0 ? (
                  <details className="mt-3 rounded-lg border border-border bg-muted/50 p-3 text-xs">
                    <summary className="cursor-pointer select-none font-medium">
                      Sources used ({citations.length})
                    </summary>
                    <ul className="mt-2 space-y-1.5">
                      {citations.map((c, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                          <a
                            href={c.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[var(--brand-600)] underline break-all"
                          >
                            {c.title || c.url}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </TabsContent>
            );
          })}
        </Tabs>
      </CardContent>
    </Card>
  );
}
