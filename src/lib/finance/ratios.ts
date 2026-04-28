import type { FinancialModel } from "@/lib/xbrl";
import { avg, cagrSeries, get, ratio, yoy } from "./helpers";

export type RatiosSeries = {
  years: number[];
  grossMargin: (number | null)[];
  operatingMargin: (number | null)[];
  netMargin: (number | null)[];
  fcfMargin: (number | null)[];
  rdPctRevenue: (number | null)[];
  sbcPctRevenue: (number | null)[];
  sbcPctNetIncome: (number | null)[];
  effectiveTaxRate: (number | null)[];
  revenueYoY: (number | null)[];
  operatingIncomeYoY: (number | null)[];
  fcfYoY: (number | null)[];
  roe: (number | null)[];
  roa: (number | null)[];
  roic: (number | null)[];
  debtToEquity: (number | null)[];
  currentRatio: (number | null)[];
  quickRatio: (number | null)[];
};

export type RatiosSummary = {
  revenueCAGR3: number | null;
  revenueCAGR5: number | null;
  revenueCAGR10: number | null;
  operatingIncomeCAGR5: number | null;
  fcfCAGR5: number | null;
  grossMarginLatest: number | null;
  operatingMarginLatest: number | null;
  netMarginLatest: number | null;
  fcfMarginLatest: number | null;
  roicLatest: number | null;
  roeLatest: number | null;
  roaLatest: number | null;
  debtToEquityLatest: number | null;
};

// Invested capital (common approximation): Total Equity + Long-term Debt
function investedCapital(model: FinancialModel): (number | null)[] {
  const equity = get(model.balanceSheet, "Total Stockholders' Equity");
  const ltd = get(model.balanceSheet, "Long-term Debt");
  return model.periods.map((_, i) => {
    const e = equity[i];
    const d = ltd[i];
    if (e === null && d === null) return null;
    return (e ?? 0) + (d ?? 0);
  });
}

// NOPAT ≈ Operating Income × (1 - effective tax rate)
function nopat(
  opInc: (number | null)[],
  etr: (number | null)[],
): (number | null)[] {
  return opInc.map((op, i) => {
    const t = etr[i];
    if (op === null) return null;
    // If no tax rate, use 21% statutory as a fallback with a flag? For correctness, return null.
    if (t === null) return null;
    return op * (1 - t);
  });
}

// Quick ratio numerator ≈ Cash + Short-term Investments + Receivables
function quickAssets(model: FinancialModel): (number | null)[] {
  const cash = get(model.balanceSheet, "Cash & Equivalents");
  const sti = get(model.balanceSheet, "Short-term Investments");
  const ar = get(model.balanceSheet, "Accounts Receivable");
  return model.periods.map((_, i) => {
    const c = cash[i];
    const s = sti[i];
    const r = ar[i];
    if (c === null && s === null && r === null) return null;
    return (c ?? 0) + (s ?? 0) + (r ?? 0);
  });
}

export function computeRatios(model: FinancialModel): {
  series: RatiosSeries;
  summary: RatiosSummary;
} {
  const years = model.periods.map((p) => p.fy);
  const revenue = get(model.incomeStatement, "Revenue");
  const gross = get(model.incomeStatement, "Gross Profit");
  const opInc = get(model.incomeStatement, "Operating Income");
  const ni = get(model.incomeStatement, "Net Income");
  const pretax = get(model.incomeStatement, "Pretax Income");
  const tax = get(model.incomeStatement, "Income Tax Expense");
  const rd = get(model.incomeStatement, "Research & Development");
  const ocf = get(model.cashFlow, "Operating Cash Flow");
  const capex = get(model.cashFlow, "CapEx");
  const sbc = get(model.cashFlow, "Stock-Based Compensation");
  const equity = get(model.balanceSheet, "Total Stockholders' Equity");
  const assets = get(model.balanceSheet, "Total Assets");
  const ltd = get(model.balanceSheet, "Long-term Debt");
  const curAssets = get(model.balanceSheet, "Total Current Assets");
  const curLiab = get(model.balanceSheet, "Total Current Liabilities");

  const fcf = revenue.map((_, i) => {
    const o = ocf[i];
    const c = capex[i];
    if (o === null || c === null) return null;
    // CapEx is reported as a positive payment — so FCF = OCF - CapEx
    return o - c;
  });

  const etr = pretax.map((p, i) => {
    const t = tax[i];
    if (p === null || t === null || p === 0) return null;
    return t / p;
  });
  const ic = investedCapital(model);
  const nopatSeries = nopat(opInc, etr);
  const qa = quickAssets(model);

  const series: RatiosSeries = {
    years,
    grossMargin: revenue.map((r, i) => ratio(gross[i], r)),
    operatingMargin: revenue.map((r, i) => ratio(opInc[i], r)),
    netMargin: revenue.map((r, i) => ratio(ni[i], r)),
    fcfMargin: revenue.map((r, i) => ratio(fcf[i], r)),
    rdPctRevenue: revenue.map((r, i) => ratio(rd[i], r)),
    sbcPctRevenue: revenue.map((r, i) => ratio(sbc[i], r)),
    sbcPctNetIncome: ni.map((n, i) => ratio(sbc[i], n)),
    effectiveTaxRate: etr,
    revenueYoY: yoy(revenue),
    operatingIncomeYoY: yoy(opInc),
    fcfYoY: yoy(fcf),
    roe: ni.map((n, i) => {
      const avgEq = avg(equity[i], equity[i - 1]);
      return ratio(n, avgEq);
    }),
    roa: ni.map((n, i) => {
      const avgAs = avg(assets[i], assets[i - 1]);
      return ratio(n, avgAs);
    }),
    roic: nopatSeries.map((n, i) => {
      const avgIc = avg(ic[i], ic[i - 1]);
      return ratio(n, avgIc);
    }),
    debtToEquity: ltd.map((d, i) => ratio(d, equity[i])),
    currentRatio: curAssets.map((a, i) => ratio(a, curLiab[i])),
    quickRatio: qa.map((a, i) => ratio(a, curLiab[i])),
  };

  const summary: RatiosSummary = {
    revenueCAGR3: cagrSeries(revenue, 3),
    revenueCAGR5: cagrSeries(revenue, 5),
    revenueCAGR10: cagrSeries(revenue, 10),
    operatingIncomeCAGR5: cagrSeries(opInc, 5),
    fcfCAGR5: cagrSeries(fcf, 5),
    grossMarginLatest: last(series.grossMargin),
    operatingMarginLatest: last(series.operatingMargin),
    netMarginLatest: last(series.netMargin),
    fcfMarginLatest: last(series.fcfMargin),
    roicLatest: last(series.roic),
    roeLatest: last(series.roe),
    roaLatest: last(series.roa),
    debtToEquityLatest: last(series.debtToEquity),
  };
  return { series, summary };
}

function last<T>(arr: T[]): T | null {
  if (!arr || arr.length === 0) return null;
  return arr[arr.length - 1] ?? null;
}
