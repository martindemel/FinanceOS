import { z } from "zod";
import { appendJsonl, readJson, writeJson } from "./cache";

const NEWS_TTL_MS = 15 * 60 * 1000;

export type NewsItem = {
  headline: string;
  source: string;
  url: string;
  datetime: string;
  summary: string | null;
};

const FinnhubNewsSchema = z.array(
  z
    .object({
      category: z.string().optional(),
      datetime: z.number(),
      headline: z.string(),
      id: z.number(),
      image: z.string().optional(),
      related: z.string().optional(),
      source: z.string(),
      summary: z.string().optional(),
      url: z.string(),
    })
    .passthrough(),
);

function finnhubKey(): string | null {
  const k = process.env.FINNHUB_API_KEY;
  return k && k.trim().length > 0 ? k : null;
}

function tavilyKey(): string | null {
  const k = process.env.TAVILY_API_KEY;
  return k && k.trim().length > 0 ? k : null;
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function getCompanyNews(ticker: string): Promise<NewsItem[]> {
  const cacheFile = `${ticker}-news.json`;
  const cached = await readJson<NewsItem[]>(cacheFile, NEWS_TTL_MS);
  if (cached) return cached;
  const key = finnhubKey();
  if (!key) {
    await writeJson(cacheFile, []);
    return [];
  }
  const to = new Date();
  const from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const start = Date.now();
  const url = `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(
    ticker,
  )}&from=${fmt(from)}&to=${fmt(to)}&token=${key}`;
  const res = await fetch(url, { cache: "no-store" });
  await appendJsonl("market.jsonl", {
    ts: new Date().toISOString(),
    url: url.replace(key, "<REDACTED>"),
    status: res.status,
    duration_ms: Date.now() - start,
  });
  if (!res.ok) return [];
  const json = await res.json();
  const parsed = FinnhubNewsSchema.safeParse(json);
  if (!parsed.success) return [];
  const items: NewsItem[] = parsed.data
    .sort((a, b) => b.datetime - a.datetime)
    .slice(0, 50)
    .map((n) => ({
      headline: n.headline,
      source: n.source,
      url: n.url,
      datetime: new Date(n.datetime * 1000).toISOString(),
      summary: n.summary ?? null,
    }));
  await writeJson(cacheFile, items);
  return items;
}

// Tavily search — returns null if key missing.
const TavilyResponseSchema = z
  .object({
    query: z.string().optional(),
    answer: z.string().nullable().optional(),
    results: z
      .array(
        z
          .object({
            title: z.string(),
            url: z.string(),
            content: z.string().optional(),
            score: z.number().optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

export type SearchHit = { title: string; url: string; content: string; score?: number };

export async function webSearch(
  query: string,
  maxResults = 8,
): Promise<{ query: string; answer: string | null; results: SearchHit[] } | null> {
  const key = tavilyKey();
  if (!key) return null;
  const start = Date.now();
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: key,
      query,
      search_depth: "advanced",
      include_answer: true,
      max_results: maxResults,
    }),
    cache: "no-store",
  });
  await appendJsonl("market.jsonl", {
    ts: new Date().toISOString(),
    url: "https://api.tavily.com/search",
    query,
    status: res.status,
    duration_ms: Date.now() - start,
  });
  if (!res.ok) return null;
  const json = await res.json();
  const parsed = TavilyResponseSchema.safeParse(json);
  if (!parsed.success) return null;
  return {
    query,
    answer: parsed.data.answer ?? null,
    results: (parsed.data.results ?? []).map((r) => ({
      title: r.title,
      url: r.url,
      content: r.content ?? "",
      score: r.score,
    })),
  };
}
