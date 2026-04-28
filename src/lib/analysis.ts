import type { FinancialModel } from "./xbrl";
import type { MarketQuote, CompanyProfile } from "./market";
import type { NewsItem } from "./news";
import { computeRatios, type RatiosSeries, type RatiosSummary } from "./finance/ratios";
import { computeFcf, buildFcfBridge, type FcfSeries, type FcfBridge } from "./finance/fcf";
import { buildValuation, type ValuationResult } from "./finance/valuation";
import { computeQualityFlags, type QualityFlag } from "./finance/quality";
import { computeCapitalAllocation, type CapitalAllocation } from "./finance/capital_allocation";
import { getPeers } from "./finance/peers";

export type Analysis = {
  meta: {
    ticker: string;
    cik: string;
    entityName: string;
    accession: string;
    filingDate: string;
    periodEnd: string;
    fiscalYear: number;
    generatedAt: string;
  };
  model: FinancialModel;
  quote: MarketQuote;
  profile: CompanyProfile;
  news: NewsItem[];
  mdnaPreview: string;
  ratios: { series: RatiosSeries; summary: RatiosSummary };
  fcf: FcfSeries;
  fcfBridge: FcfBridge | null;
  valuation: ValuationResult;
  quality: QualityFlag[];
  capital: CapitalAllocation;
  peers: string[];
};

export function buildAnalysis(
  model: FinancialModel,
  quote: MarketQuote,
  profile: CompanyProfile,
  news: NewsItem[],
  mdna: string,
  meta: Analysis["meta"],
): Analysis {
  const ratios = computeRatios(model);
  const fcf = computeFcf(model);
  const fcfBridge = buildFcfBridge(model, model.periods.length - 1);
  const valuation = buildValuation(model, quote, profile);
  const quality = computeQualityFlags(model);
  const capital = computeCapitalAllocation(model);
  return {
    meta,
    model,
    quote,
    profile,
    news,
    mdnaPreview: mdna.slice(0, 2000),
    ratios,
    fcf,
    fcfBridge,
    valuation,
    quality,
    capital,
    peers: getPeers(meta.ticker),
  };
}
