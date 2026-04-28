import type { FinancialModel } from "@/lib/xbrl";
import type { MarketQuote, CompanyProfile } from "@/lib/market";
import { get } from "./helpers";
import { computeFcf } from "./fcf";

export type TrailingMultiples = {
  price: number | null;
  marketCap: number | null;
  ev: number | null;
  peTtm: number | null;
  pFcf: number | null;
  evEbitda: number | null;
  evRevenue: number | null;
  pBook: number | null;
  fcfYield: number | null;
  earningsYield: number | null;
};

export type MultiplesHistory = {
  year: number;
  pe: number | null;
  evEbitda: number | null;
  evRevenue: number | null;
  pFcf: number | null;
}[];

export type DcfInputs = {
  startingFcf: number; // USD
  growthYear1to5: number; // decimal
  terminalGrowth: number; // decimal
  wacc: number; // decimal
  sharesOutstanding: number;
  netDebt: number; // Debt - Cash
};

export type DcfOutput = {
  inputs: DcfInputs;
  projectedFcf: number[]; // years 1..5
  terminalValue: number;
  pvProjectedFcf: number[];
  pvTerminal: number;
  enterpriseValue: number;
  equityValue: number;
  intrinsicValuePerShare: number;
};

export type SensitivityGrid = {
  waccs: number[];
  terminalGrowths: number[];
  // [i][j] = intrinsic value per share at waccs[i], terminalGrowths[j]
  values: (number | null)[][];
};

export type ValuationResult = {
  trailing: TrailingMultiples;
  history: MultiplesHistory;
  historicalBands: {
    pe: { min: number; median: number; max: number } | null;
    evEbitda: { min: number; median: number; max: number } | null;
    pFcf: { min: number; median: number; max: number } | null;
    evRevenue: { min: number; median: number; max: number } | null;
  };
  dcf: DcfOutput | null;
  sensitivity: SensitivityGrid | null;
  reverseDcf: {
    impliedFcfGrowth: number; // decimal
    assumedTerminalGrowth: number;
    assumedWacc: number;
    realized5yFcfCagr: number | null;
    expectationGap: "bull" | "bear" | "neutral" | null;
  } | null;
};

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function band(values: (number | null)[]): { min: number; median: number; max: number } | null {
  const ok = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (ok.length < 3) return null;
  return { min: Math.min(...ok), median: median(ok), max: Math.max(...ok) };
}

// EBITDA ≈ Operating Income + D&A
function ebitda(model: FinancialModel, i: number): number | null {
  const op = get(model.incomeStatement, "Operating Income")[i];
  const da = get(model.cashFlow, "Depreciation & Amortization")[i];
  if (op === null && da === null) return null;
  return (op ?? 0) + (da ?? 0);
}

function netDebt(model: FinancialModel, i: number): number | null {
  const cash = get(model.balanceSheet, "Cash & Equivalents")[i];
  const sti = get(model.balanceSheet, "Short-term Investments")[i];
  const ltd = get(model.balanceSheet, "Long-term Debt")[i];
  if (ltd === null && cash === null && sti === null) return null;
  return (ltd ?? 0) - (cash ?? 0) - (sti ?? 0);
}

export function buildHistory(
  model: FinancialModel,
  avgSharesForYear: (i: number) => number | null,
  priceForYear: (i: number) => number | null,
): MultiplesHistory {
  const ni = get(model.incomeStatement, "Net Income");
  const revenue = get(model.incomeStatement, "Revenue");
  const fcfSeries = computeFcf(model).fcf;
  return model.periods.map((p, i) => {
    const shares = avgSharesForYear(i);
    const price = priceForYear(i);
    const mcap = shares && price ? shares * price : null;
    const nd = netDebt(model, i);
    const ev = mcap !== null && nd !== null ? mcap + nd : null;
    const eb = ebitda(model, i);
    return {
      year: p.fy,
      pe: mcap !== null && ni[i] !== null && ni[i]! > 0 ? mcap / ni[i]! : null,
      evEbitda: ev !== null && eb !== null && eb > 0 ? ev / eb : null,
      evRevenue: ev !== null && revenue[i] !== null && revenue[i]! > 0 ? ev / revenue[i]! : null,
      pFcf: mcap !== null && fcfSeries[i] !== null && fcfSeries[i]! > 0 ? mcap / fcfSeries[i]! : null,
    };
  });
}

// DCF: 5-year FCF projection with Gordon growth terminal.
export function runDcf(inputs: DcfInputs): DcfOutput {
  const { startingFcf, growthYear1to5, terminalGrowth, wacc, sharesOutstanding, netDebt } = inputs;
  const projected: number[] = [];
  let last = startingFcf;
  for (let year = 1; year <= 5; year++) {
    last = last * (1 + growthYear1to5);
    projected.push(last);
  }
  const terminalFcf = last * (1 + terminalGrowth);
  const terminalValue = wacc > terminalGrowth ? terminalFcf / (wacc - terminalGrowth) : terminalFcf / 0.01;
  const pvProjected = projected.map((f, i) => f / Math.pow(1 + wacc, i + 1));
  const pvTerminal = terminalValue / Math.pow(1 + wacc, 5);
  const ev = pvProjected.reduce((a, b) => a + b, 0) + pvTerminal;
  const equity = ev - netDebt;
  const perShare = sharesOutstanding > 0 ? equity / sharesOutstanding : 0;
  return {
    inputs,
    projectedFcf: projected,
    terminalValue,
    pvProjectedFcf: pvProjected,
    pvTerminal,
    enterpriseValue: ev,
    equityValue: equity,
    intrinsicValuePerShare: perShare,
  };
}

export function buildSensitivity(base: DcfInputs): SensitivityGrid {
  const waccs = [base.wacc - 0.015, base.wacc - 0.0075, base.wacc, base.wacc + 0.0075, base.wacc + 0.015];
  const terminalGrowths = [0.01, 0.02, 0.025, 0.03, 0.035];
  const values: (number | null)[][] = waccs.map((w) =>
    terminalGrowths.map((g) => {
      try {
        const res = runDcf({ ...base, wacc: w, terminalGrowth: g });
        return res.intrinsicValuePerShare;
      } catch {
        return null;
      }
    }),
  );
  return { waccs, terminalGrowths, values };
}

// Reverse DCF: bisection to find growth s.t. intrinsic per-share == current price
export function reverseDcf(
  targetPrice: number,
  base: DcfInputs,
): { impliedGrowth: number | null } {
  const priceFor = (g: number) => runDcf({ ...base, growthYear1to5: g }).intrinsicValuePerShare;
  let lo = -0.25;
  let hi = 0.6;
  let valueLo = priceFor(lo);
  let valueHi = priceFor(hi);
  if (valueLo > targetPrice || valueHi < targetPrice) {
    // target outside bounds
    if (valueHi < targetPrice) {
      // market is pricing in even higher growth than 60% — clamp
      return { impliedGrowth: 0.6 };
    }
    return { impliedGrowth: null };
  }
  for (let iter = 0; iter < 100; iter++) {
    const mid = (lo + hi) / 2;
    const value = priceFor(mid);
    if (Math.abs(value - targetPrice) / targetPrice < 0.0005) return { impliedGrowth: mid };
    if (value < targetPrice) lo = mid;
    else hi = mid;
  }
  return { impliedGrowth: (lo + hi) / 2 };
}

export function buildValuation(
  model: FinancialModel,
  quote: MarketQuote,
  profile: CompanyProfile,
): ValuationResult {
  const lastIdx = model.periods.length - 1;
  const ni = get(model.incomeStatement, "Net Income");
  const revenue = get(model.incomeStatement, "Revenue");
  const equity = get(model.balanceSheet, "Total Stockholders' Equity");
  const fcfSeries = computeFcf(model).fcf;
  const eb = ebitda(model, lastIdx);
  const nd = netDebt(model, lastIdx) ?? 0;
  const shares =
    profile.sharesOutstanding ??
    get(model.balanceSheet, "Common Shares Outstanding")[lastIdx] ??
    null;
  const price = quote.price;
  const mcap =
    profile.marketCap ?? (shares !== null && price !== null ? shares * price : null);
  const ev = mcap !== null ? mcap + nd : null;

  const pe = mcap !== null && ni[lastIdx] !== null && ni[lastIdx]! > 0 ? mcap / ni[lastIdx]! : null;
  const pFcf = mcap !== null && fcfSeries[lastIdx] !== null && fcfSeries[lastIdx]! > 0 ? mcap / fcfSeries[lastIdx]! : null;
  const evEbitda = ev !== null && eb !== null && eb > 0 ? ev / eb : null;
  const evRev = ev !== null && revenue[lastIdx] !== null && revenue[lastIdx]! > 0 ? ev / revenue[lastIdx]! : null;
  const pb = mcap !== null && equity[lastIdx] !== null && equity[lastIdx]! > 0 ? mcap / equity[lastIdx]! : null;
  const fcfYield = mcap !== null && fcfSeries[lastIdx] !== null && mcap > 0 ? fcfSeries[lastIdx]! / mcap : null;
  const earningsYield = mcap !== null && ni[lastIdx] !== null && mcap > 0 ? ni[lastIdx]! / mcap : null;

  const trailing: TrailingMultiples = {
    price,
    marketCap: mcap,
    ev,
    peTtm: pe,
    pFcf,
    evEbitda,
    evRevenue: evRev,
    pBook: pb,
    fcfYield,
    earningsYield,
  };

  // For historical bands, approximate with current price applied to each year's NI, revenue, EBITDA, FCF.
  // Without real historical prices, use the current price as a pragmatic anchor for "if price = current, what was the multiple at each year's financials?"
  // This is a recognized limitation of a local build; surface it as a "vs 5y fundamentals at current price" label in the UI.
  const history = buildHistory(
    model,
    () => shares ?? null,
    () => price,
  );

  const historicalBands = {
    pe: band(history.map((h) => h.pe)),
    evEbitda: band(history.map((h) => h.evEbitda)),
    pFcf: band(history.map((h) => h.pFcf)),
    evRevenue: band(history.map((h) => h.evRevenue)),
  };

  // DCF base case
  const startingFcf = fcfSeries[lastIdx];
  const fcfCagr5 = (() => {
    const prior = fcfSeries[fcfSeries.length - 1 - 5];
    if (startingFcf === null || prior === null || prior <= 0 || startingFcf <= 0) return null;
    return Math.pow(startingFcf / prior, 1 / 5) - 1;
  })();
  const beta = profile.beta ?? 1.1;
  const riskFree = 0.0425;
  const equityPremium = 0.05;
  const wacc = Math.max(0.05, Math.min(0.15, riskFree + beta * equityPremium));
  const growthDefault = Math.max(0.02, Math.min(0.25, fcfCagr5 ?? 0.08));

  let dcf: DcfOutput | null = null;
  let sensitivity: SensitivityGrid | null = null;
  let reverse: ValuationResult["reverseDcf"] = null;

  if (startingFcf !== null && shares !== null && shares > 0) {
    const baseInputs: DcfInputs = {
      startingFcf,
      growthYear1to5: growthDefault,
      terminalGrowth: 0.025,
      wacc,
      sharesOutstanding: shares,
      netDebt: nd,
    };
    dcf = runDcf(baseInputs);
    sensitivity = buildSensitivity(baseInputs);
    if (price !== null) {
      const { impliedGrowth } = reverseDcf(price, baseInputs);
      let gap: "bull" | "bear" | "neutral" | null = null;
      if (impliedGrowth !== null && fcfCagr5 !== null) {
        const diff = impliedGrowth - fcfCagr5;
        gap = diff > 0.02 ? "bull" : diff < -0.02 ? "bear" : "neutral";
      }
      reverse = {
        impliedFcfGrowth: impliedGrowth ?? 0,
        assumedTerminalGrowth: 0.025,
        assumedWacc: wacc,
        realized5yFcfCagr: fcfCagr5,
        expectationGap: gap,
      };
    }
  }

  return {
    trailing,
    history,
    historicalBands,
    dcf,
    sensitivity,
    reverseDcf: reverse,
  };
}
