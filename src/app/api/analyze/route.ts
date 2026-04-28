import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { anthropic, anthropicModel, estimateCost, logLlmCall } from "@/lib/ai/anthropic";
import { PROMPTS, type PromptId } from "@/prompts";
import { runFullIngest } from "@/lib/ingest";
import { buildStaticContext, buildNewsContext } from "@/lib/ai/build-context";
import { writeText } from "@/lib/cache";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 min

type Body = {
  step: PromptId;
  ticker: string;
  accession?: string;
};

type AnthropicApiError = Error & { status?: number; headers?: Record<string, string> };

function isApiError(err: unknown): err is AnthropicApiError {
  return err instanceof Error && "status" in err;
}

function sseEvent(event: string, data: Record<string, unknown>): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: NextRequest) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const { step, ticker, accession } = body;
  if (!step || !PROMPTS[step]) {
    return new Response(`Unknown step: ${step}`, { status: 400 });
  }
  if (!ticker) return new Response("Missing ticker", { status: 400 });

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || key.trim().length === 0) {
    return new Response(
      JSON.stringify({ error: "ANTHROPIC_API_KEY is not set", code: "NO_KEY" }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  }

  const analysis = await runFullIngest(ticker, accession);
  const prompt = PROMPTS[step];
  const staticContext = buildStaticContext(analysis);
  const newsContext = buildNewsContext(analysis, 15);

  const systemText =
    `You are an equity analyst producing professional output for a user evaluating the ${analysis.meta.entityName} (${analysis.meta.ticker}) FY${analysis.meta.fiscalYear} 10-K. ` +
    `Your output must be specific, numeric, and grounded. Never fabricate missing data. Respect 10-K copyright — paraphrase, ≤ 15 words per verbatim quote, ≤ 1 quote.`;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(sseEvent(event, data)));
      };
      const startTime = Date.now();
      let acc = "";
      let cacheCreation = 0;
      let cacheRead = 0;
      let inputTokens = 0;
      let outputTokens = 0;
      const citations: { title: string; url: string; accessed_at: string }[] = [];
      try {
        send("status", { phase: "starting", step, label: prompt.label });

        const tools = prompt.tools
          ? [
              {
                type: "web_search_20250305",
                name: "web_search",
                max_uses: 5,
              },
            ]
          : undefined;

        const userMsg =
          prompt.body +
          "\n\n<financials>\n" +
          staticContext +
          "\n</financials>\n\n<news>\n" +
          newsContext +
          "\n</news>\n\n" +
          `Produce the output now for ${analysis.meta.ticker} FY${analysis.meta.fiscalYear}.`;

        // cache_control applied at the end of the user message's static context so it's reused across steps.
        const client = anthropic();
        // NOTE: extended thinking (adaptive mode) consumes the max_tokens budget.
        // On Sonnet 4.6 with max_tokens = 4000–8000, adaptive thinking was exhausting the entire
        // budget on reasoning tokens, leaving zero visible text output. Since our prompts operate
        // on pre-computed ratios + valuations (no derivation needed), extended thinking is not
        // required — we omit the `thinking` field so all output tokens go to the narrative.
        const params = {
          model: anthropicModel(),
          max_tokens: prompt.maxTokens,
          system: [
            {
              type: "text",
              text: systemText,
            },
          ],
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Static filing context (cached across analyses on this ticker/accession):\n\n" + staticContext,
                  cache_control: { type: "ephemeral" },
                },
                {
                  type: "text",
                  text: userMsg,
                },
              ],
            },
          ],
          ...(tools ? { tools } : {}),
        } as unknown as Anthropic.MessageCreateParamsStreaming;

        const streaming = client.messages.stream(params);

        streaming.on("text", (delta: string) => {
          acc += delta;
          send("text", { delta });
        });

        streaming.on("streamEvent", (event) => {
          if (event.type === "content_block_start" && event.content_block.type === "server_tool_use") {
            const input = (event.content_block as { input?: unknown }).input;
            send("tool_use", {
              name: (event.content_block as { name?: string }).name ?? "tool",
              input,
            });
          }
          if (event.type === "content_block_start" && event.content_block.type === "web_search_tool_result") {
            const content = (event.content_block as { content?: unknown }).content;
            if (Array.isArray(content)) {
              for (const r of content) {
                const rec = r as Record<string, unknown>;
                if (rec && typeof rec === "object" && "url" in rec && "title" in rec) {
                  citations.push({
                    title: String(rec.title),
                    url: String(rec.url),
                    accessed_at: new Date().toISOString(),
                  });
                }
              }
              send("citations", { citations });
            }
          }
        });

        const finalMessage = await streaming.finalMessage();
        const usage = finalMessage.usage as unknown as {
          input_tokens?: number;
          output_tokens?: number;
          cache_creation_input_tokens?: number;
          cache_read_input_tokens?: number;
        };
        inputTokens = usage.input_tokens ?? 0;
        outputTokens = usage.output_tokens ?? 0;
        cacheCreation = usage.cache_creation_input_tokens ?? 0;
        cacheRead = usage.cache_read_input_tokens ?? 0;
        const cost = estimateCost(usage);

        await writeText(
          `${analysis.meta.ticker}-${analysis.meta.cik}-${analysis.meta.accession}-analysis-${step}.md`,
          acc,
        );
        await logLlmCall(analysis.meta.ticker, {
          ticker: analysis.meta.ticker,
          accession: analysis.meta.accession,
          step,
          model: anthropicModel(),
          input_tokens: inputTokens,
          output_tokens: outputTokens,
          cache_read_tokens: cacheRead,
          cache_creation_tokens: cacheCreation,
          duration_ms: Date.now() - startTime,
          cost_estimate_usd: cost,
          tools_used: Boolean(tools),
        });

        send("done", {
          usage: {
            input_tokens: inputTokens,
            output_tokens: outputTokens,
            cache_read_tokens: cacheRead,
            cache_creation_tokens: cacheCreation,
            cost_estimate_usd: cost,
            duration_ms: Date.now() - startTime,
          },
          citations,
          file: `${analysis.meta.ticker}-${analysis.meta.cik}-${analysis.meta.accession}-analysis-${step}.md`,
        });
        controller.close();
      } catch (err) {
        if (isApiError(err)) {
          const status = err.status ?? 0;
          const code = status === 401 || status === 403 ? "AUTH" : status === 429 || status === 529 ? "RATE" : "API";
          send("error", { code, status, message: err.message });
        } else {
          send("error", {
            code: "UNKNOWN",
            message: err instanceof Error ? err.message : String(err),
          });
        }
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

