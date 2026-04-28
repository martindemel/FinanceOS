// Server-only orchestrator: ticker → full Analysis object.
// Not marked with "server-only" to avoid the optional dep; never import this from client code.
import {
  resolveTicker,
  getCompanyFacts,
  getSubmissions,
  fetchTenKHtml,
  type TenKFiling,
} from "./sec";
import { buildFinancialModel } from "./xbrl";
import { getQuote, getProfile } from "./market";
import { getCompanyNews } from "./news";
import { extractMdna } from "./mdna";
import { buildAnalysis, type Analysis } from "./analysis";
import { writeJson } from "./cache";

export async function runFullIngest(
  tickerInput: string,
  accession?: string,
): Promise<Analysis> {
  const entry = await resolveTicker(tickerInput);
  if (!entry) throw new Error(`Ticker not found: ${tickerInput}`);
  const subs = await getSubmissions(entry.cik);
  let filing: TenKFiling;
  if (accession) {
    const match = subs.tenK.find((f) => f.accession === accession || f.accessionRaw === accession);
    if (!match) throw new Error(`Accession ${accession} not found for ${entry.ticker}`);
    filing = match;
  } else {
    if (subs.tenK.length === 0) throw new Error(`No 10-K filings found for ${entry.ticker}`);
    filing = subs.tenK[0];
  }
  const [facts, quote, profile, news] = await Promise.all([
    getCompanyFacts(entry.cik, entry.ticker),
    getQuote(entry.ticker),
    getProfile(entry.ticker),
    getCompanyNews(entry.ticker),
  ]);
  const model = buildFinancialModel(facts, entry.ticker, entry.cik);
  const html = await fetchTenKHtml(
    filing.primaryDocumentUrl,
    `${entry.ticker}-${entry.cik}-${filing.accession}-10k.html`,
  );
  const mdna = await extractMdna(html, `${entry.ticker}-${entry.cik}-${filing.accession}-mdna.txt`);

  const analysis = buildAnalysis(model, quote, profile, news, mdna, {
    ticker: entry.ticker,
    cik: entry.cik,
    entityName: subs.name || facts.entityName,
    accession: filing.accession,
    filingDate: filing.filingDate,
    periodEnd: filing.reportDate,
    fiscalYear: filing.fiscalYear,
    generatedAt: new Date().toISOString(),
  });
  await writeJson(
    `${entry.ticker}-${entry.cik}-${filing.accession}-analysis.json`,
    analysis,
  );
  return analysis;
}
