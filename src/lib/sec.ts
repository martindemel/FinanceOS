import pThrottle from "p-throttle";
import { z } from "zod";
import Fuse from "fuse.js";
import { appendJsonl, readJson, writeJson, readText, writeText } from "./cache";

const SEC_BASE = "https://data.sec.gov";
const SEC_WWW = "https://www.sec.gov";

const TICKER_TTL_MS = 24 * 60 * 60 * 1000;
const FACTS_TTL_MS = 6 * 60 * 60 * 1000;
const SUBMISSIONS_TTL_MS = 6 * 60 * 60 * 1000;

function userAgent(): string {
  const ua = process.env.SEC_USER_AGENT;
  if (!ua || ua.trim().length === 0) {
    return "AI Equity Storytelling local-dev@example.com";
  }
  return ua;
}

// SEC rate limit: 10 req/sec
const throttle = pThrottle({ limit: 9, interval: 1000 });

async function fetchWithBackoff(url: string, init?: RequestInit, attempts = 4): Promise<Response> {
  let lastError: unknown = null;
  for (let i = 0; i < attempts; i++) {
    const start = Date.now();
    try {
      const res = await fetch(url, {
        ...init,
        headers: {
          "User-Agent": userAgent(),
          Accept: init?.headers && "Accept" in (init.headers as Record<string, string>)
            ? (init.headers as Record<string, string>).Accept
            : "application/json",
          ...(init?.headers as Record<string, string> | undefined),
        },
      });
      await appendJsonl("sec.jsonl", {
        ts: new Date().toISOString(),
        url,
        status: res.status,
        duration_ms: Date.now() - start,
        attempt: i + 1,
      });
      if (res.ok) return res;
      if (res.status === 429 || res.status === 503) {
        const backoff = 400 * Math.pow(2, i);
        await new Promise((r) => setTimeout(r, backoff));
        continue;
      }
      throw new Error(`SEC ${res.status} for ${url}`);
    } catch (err) {
      lastError = err;
      if (i === attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, i)));
    }
  }
  throw lastError ?? new Error(`SEC fetch failed: ${url}`);
}

export const secGet = throttle(async (url: string): Promise<Response> => {
  return fetchWithBackoff(url);
});

export type TickerEntry = { cik: string; ticker: string; name: string };

const TickerSchema = z.record(
  z.string(),
  z.object({
    cik_str: z.number(),
    ticker: z.string(),
    title: z.string(),
  }),
);

export async function loadTickerIndex(): Promise<TickerEntry[]> {
  const cached = await readJson<TickerEntry[]>("ticker-index.json", TICKER_TTL_MS);
  if (cached) return cached;
  const res = await secGet(`${SEC_WWW}/files/company_tickers.json`);
  const json = await res.json();
  const parsed = TickerSchema.parse(json);
  const entries: TickerEntry[] = Object.values(parsed).map((v) => ({
    cik: String(v.cik_str).padStart(10, "0"),
    ticker: v.ticker.toUpperCase(),
    name: v.title,
  }));
  await writeJson("ticker-index.json", entries);
  return entries;
}

export async function resolveTicker(query: string): Promise<TickerEntry | null> {
  if (!query) return null;
  const idx = await loadTickerIndex();
  const q = query.trim().toUpperCase();
  const exact = idx.find((e) => e.ticker === q);
  if (exact) return exact;
  const fuse = new Fuse(idx, {
    keys: ["ticker", "name"],
    threshold: 0.3,
    ignoreLocation: true,
  });
  const hit = fuse.search(query).at(0);
  return hit ? hit.item : null;
}

export async function searchTickers(query: string, limit = 20): Promise<TickerEntry[]> {
  const idx = await loadTickerIndex();
  if (!query || query.length === 0) return idx.slice(0, limit);
  const fuse = new Fuse(idx, {
    keys: [
      { name: "ticker", weight: 0.7 },
      { name: "name", weight: 0.3 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
    includeScore: true,
  });
  return fuse
    .search(query)
    .slice(0, limit)
    .map((h) => h.item);
}

// Submissions JSON (filings index)
const FilingsSchema = z
  .object({
    cik: z.union([z.string(), z.number()]).transform((v) => String(v).padStart(10, "0")),
    name: z.string().optional(),
    tickers: z.array(z.string()).optional(),
    sic: z.string().optional(),
    sicDescription: z.string().optional(),
    filings: z.object({
      recent: z.object({
        accessionNumber: z.array(z.string()),
        filingDate: z.array(z.string()),
        reportDate: z.array(z.string()),
        form: z.array(z.string()),
        primaryDocument: z.array(z.string()),
      }),
    }),
  })
  .passthrough();

export type TenKFiling = {
  accession: string;
  accessionRaw: string;
  filingDate: string;
  reportDate: string;
  primaryDocument: string;
  primaryDocumentUrl: string;
  fiscalYear: number;
};

export type SubmissionsInfo = {
  cik: string;
  name: string;
  ticker: string;
  sic?: string;
  sicDescription?: string;
  tenK: TenKFiling[];
};

// SEC annual-report forms:
//   10-K / 10-K/A  — US domestic filers
//   20-F / 20-F/A  — foreign private issuers (Infosys, TSM, BABA, SAP, Nestle ADR, ...)
//   40-F / 40-F/A  — Canadian issuers under the MJDS regime (Shopify, RY, TD, ...)
// Everything here is an "annual report" even though the label says "10-K" for historical reasons.
export const ANNUAL_REPORT_FORMS = new Set([
  "10-K",
  "10-K/A",
  "20-F",
  "20-F/A",
  "40-F",
  "40-F/A",
]);

export function isAnnualReportForm(form: string | null | undefined): boolean {
  return !!form && ANNUAL_REPORT_FORMS.has(form);
}

export async function getSubmissions(cik: string): Promise<SubmissionsInfo> {
  const cached = await readJson<SubmissionsInfo>(`submissions-${cik}.json`, SUBMISSIONS_TTL_MS);
  if (cached) return cached;
  const res = await secGet(`${SEC_BASE}/submissions/CIK${cik}.json`);
  const json = await res.json();
  const parsed = FilingsSchema.parse(json);
  const recent = parsed.filings.recent;
  const out: TenKFiling[] = [];
  for (let i = 0; i < recent.form.length; i++) {
    if (isAnnualReportForm(recent.form[i])) {
      const accRaw = recent.accessionNumber[i];
      const acc = accRaw.replace(/-/g, "");
      const primary = recent.primaryDocument[i];
      const reportDate = recent.reportDate[i];
      const fy = reportDate ? Number(reportDate.slice(0, 4)) : 0;
      out.push({
        accession: acc,
        accessionRaw: accRaw,
        filingDate: recent.filingDate[i],
        reportDate,
        primaryDocument: primary,
        primaryDocumentUrl: `${SEC_WWW}/Archives/edgar/data/${Number(cik)}/${acc}/${primary}`,
        fiscalYear: fy,
      });
    }
  }
  const info: SubmissionsInfo = {
    cik,
    name: parsed.name ?? "",
    ticker: (parsed.tickers && parsed.tickers[0]) ?? "",
    sic: parsed.sic,
    sicDescription: parsed.sicDescription,
    tenK: out.sort((a, b) => (a.filingDate < b.filingDate ? 1 : -1)),
  };
  await writeJson(`submissions-${cik}.json`, info);
  return info;
}

export async function getLatestTenKAccession(cik: string): Promise<TenKFiling> {
  const subs = await getSubmissions(cik);
  const latest = subs.tenK[0];
  if (!latest) throw new Error(`No annual reports (10-K / 20-F / 40-F) found for CIK ${cik}`);
  return latest;
}

// Company Facts JSON — the gold source.
// SEC returns `null` for many optional metadata strings (e.g. `label`, `description`)
// on newly-coined concepts. Use `.nullish()` instead of `.optional()` so Zod accepts both.
export const FactValueSchema = z
  .object({
    start: z.string().nullish(),
    end: z.string(),
    val: z.union([z.number(), z.string()]).transform((v) => (typeof v === "number" ? v : Number(v))),
    accn: z.string(),
    fy: z.number().nullish(),
    fp: z.string().nullish(),
    form: z.string(),
    filed: z.string(),
    frame: z.string().nullish(),
  })
  .passthrough();

export const FactConceptSchema = z
  .object({
    label: z.string().nullish(),
    description: z.string().nullish(),
    units: z.record(z.string(), z.array(FactValueSchema)),
  })
  .passthrough();

export const CompanyFactsSchema = z
  .object({
    cik: z.number(),
    entityName: z.string(),
    facts: z
      .object({
        dei: z.record(z.string(), FactConceptSchema).nullish(),
        "us-gaap": z.record(z.string(), FactConceptSchema).nullish(),
      })
      .passthrough(),
  })
  .passthrough();

export type CompanyFacts = z.infer<typeof CompanyFactsSchema>;

export async function getCompanyFacts(
  cik: string,
  ticker: string,
): Promise<CompanyFacts> {
  const cacheFile = `${ticker}-${cik}-facts.json`;
  const cached = await readJson<CompanyFacts>(cacheFile, FACTS_TTL_MS);
  if (cached) return cached;
  const res = await secGet(`${SEC_BASE}/api/xbrl/companyfacts/CIK${cik}.json`);
  const json = await res.json();
  const parsed = CompanyFactsSchema.parse(json);
  await writeJson(cacheFile, parsed);
  return parsed;
}

export async function fetchTenKHtml(
  primaryDocumentUrl: string,
  cacheKey: string,
): Promise<string> {
  const cached = await readText(cacheKey, FACTS_TTL_MS);
  if (cached) return cached;
  const res = await secGet(primaryDocumentUrl);
  const html = await res.text();
  await writeText(cacheKey, html);
  return html;
}
