import { z } from "zod";
import { appendJsonl, readJson, writeJson } from "./cache";

const QUOTE_TTL_MS = 5 * 60 * 1000;
const PROFILE_TTL_MS = 24 * 60 * 60 * 1000;

export type MarketQuote = {
  ticker: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  previousClose: number | null;
  source: "finnhub" | "manual" | "none";
  fetchedAt: string;
};

export type CompanyProfile = {
  ticker: string;
  name: string | null;
  sector: string | null;
  industry: string | null;
  country: string | null;
  marketCap: number | null; // dollars
  sharesOutstanding: number | null; // shares (absolute)
  beta: number | null;
  ipoDate: string | null;
  logo: string | null;
  exchange: string | null;
  fetchedAt: string;
};

const FinnhubQuoteSchema = z.object({
  c: z.number(), // current price
  d: z.number().nullable().optional(),
  dp: z.number().nullable().optional(),
  h: z.number().optional(),
  l: z.number().optional(),
  o: z.number().optional(),
  pc: z.number().optional(),
  t: z.number().optional(),
});

const FinnhubProfileSchema = z
  .object({
    name: z.string().optional(),
    ticker: z.string().optional(),
    finnhubIndustry: z.string().optional(),
    country: z.string().optional(),
    marketCapitalization: z.number().optional(), // millions USD
    shareOutstanding: z.number().optional(), // millions shares
    beta: z.number().optional(),
    ipo: z.string().optional(),
    logo: z.string().optional(),
    exchange: z.string().optional(),
  })
  .passthrough();

export function hasFinnhubKey(): boolean {
  return Boolean(process.env.FINNHUB_API_KEY && process.env.FINNHUB_API_KEY.trim().length > 0);
}

async function finnhubGet(url: string): Promise<Response> {
  const start = Date.now();
  const res = await fetch(url, { cache: "no-store" });
  await appendJsonl("market.jsonl", {
    ts: new Date().toISOString(),
    url: url.replace(process.env.FINNHUB_API_KEY ?? "", "<REDACTED>"),
    status: res.status,
    duration_ms: Date.now() - start,
  });
  return res;
}

export async function getQuote(ticker: string): Promise<MarketQuote> {
  const cacheFile = `${ticker}-quote.json`;
  const cached = await readJson<MarketQuote>(cacheFile, QUOTE_TTL_MS);
  if (cached) return cached;
  if (!hasFinnhubKey()) {
    const empty: MarketQuote = {
      ticker,
      price: null,
      change: null,
      changePct: null,
      previousClose: null,
      source: "none",
      fetchedAt: new Date().toISOString(),
    };
    await writeJson(cacheFile, empty);
    return empty;
  }
  const key = process.env.FINNHUB_API_KEY!;
  const res = await finnhubGet(
    `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(ticker)}&token=${key}`,
  );
  if (!res.ok) {
    return {
      ticker,
      price: null,
      change: null,
      changePct: null,
      previousClose: null,
      source: "none",
      fetchedAt: new Date().toISOString(),
    };
  }
  const json = await res.json();
  const q = FinnhubQuoteSchema.safeParse(json);
  if (!q.success) {
    return {
      ticker,
      price: null,
      change: null,
      changePct: null,
      previousClose: null,
      source: "none",
      fetchedAt: new Date().toISOString(),
    };
  }
  const quote: MarketQuote = {
    ticker,
    price: q.data.c || null,
    change: q.data.d ?? null,
    changePct: q.data.dp ?? null,
    previousClose: q.data.pc ?? null,
    source: "finnhub",
    fetchedAt: new Date().toISOString(),
  };
  await writeJson(cacheFile, quote);
  return quote;
}

export async function getProfile(ticker: string): Promise<CompanyProfile> {
  const cacheFile = `${ticker}-profile.json`;
  const cached = await readJson<CompanyProfile>(cacheFile, PROFILE_TTL_MS);
  if (cached) return cached;
  if (!hasFinnhubKey()) {
    const empty: CompanyProfile = {
      ticker,
      name: null,
      sector: null,
      industry: null,
      country: null,
      marketCap: null,
      sharesOutstanding: null,
      beta: null,
      ipoDate: null,
      logo: null,
      exchange: null,
      fetchedAt: new Date().toISOString(),
    };
    await writeJson(cacheFile, empty);
    return empty;
  }
  const key = process.env.FINNHUB_API_KEY!;
  const res = await finnhubGet(
    `https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(ticker)}&token=${key}`,
  );
  if (!res.ok) {
    const empty: CompanyProfile = {
      ticker,
      name: null,
      sector: null,
      industry: null,
      country: null,
      marketCap: null,
      sharesOutstanding: null,
      beta: null,
      ipoDate: null,
      logo: null,
      exchange: null,
      fetchedAt: new Date().toISOString(),
    };
    return empty;
  }
  const json = await res.json();
  const p = FinnhubProfileSchema.safeParse(json);
  if (!p.success) {
    return {
      ticker,
      name: null,
      sector: null,
      industry: null,
      country: null,
      marketCap: null,
      sharesOutstanding: null,
      beta: null,
      ipoDate: null,
      logo: null,
      exchange: null,
      fetchedAt: new Date().toISOString(),
    };
  }
  const profile: CompanyProfile = {
    ticker,
    name: p.data.name ?? null,
    sector: p.data.finnhubIndustry ?? null,
    industry: p.data.finnhubIndustry ?? null,
    country: p.data.country ?? null,
    marketCap:
      typeof p.data.marketCapitalization === "number"
        ? p.data.marketCapitalization * 1_000_000
        : null,
    sharesOutstanding:
      typeof p.data.shareOutstanding === "number"
        ? p.data.shareOutstanding * 1_000_000
        : null,
    beta: p.data.beta ?? null,
    ipoDate: p.data.ipo ?? null,
    logo: p.data.logo ?? null,
    exchange: p.data.exchange ?? null,
    fetchedAt: new Date().toISOString(),
  };
  await writeJson(cacheFile, profile);
  return profile;
}
