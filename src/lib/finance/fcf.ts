import type { FinancialModel } from "@/lib/xbrl";
import { get } from "./helpers";

export type FcfBridge = {
  year: number;
  netIncome: number | null;
  depreciationAmortization: number | null;
  stockBasedComp: number | null;
  changeInWorkingCapital: number | null;
  capex: number | null;
  fcf: number | null;
  ocf: number | null;
};

export type FcfSeries = {
  years: number[];
  ocf: (number | null)[];
  capex: (number | null)[];
  fcf: (number | null)[];
  ownerEarnings: (number | null)[]; // NI + D&A - CapEx (approximation)
};

export function computeFcf(model: FinancialModel): FcfSeries {
  const years = model.periods.map((p) => p.fy);
  const ocf = get(model.cashFlow, "Operating Cash Flow");
  const capex = get(model.cashFlow, "CapEx");
  const ni = get(model.incomeStatement, "Net Income");
  const da = get(model.cashFlow, "Depreciation & Amortization");

  const fcf = ocf.map((o, i) => {
    const c = capex[i];
    if (o === null || c === null) return null;
    return o - c;
  });

  const ownerEarnings = years.map((_, i) => {
    const n = ni[i];
    const d = da[i];
    const c = capex[i];
    if (n === null || c === null) return null;
    return n + (d ?? 0) - c;
  });

  return { years, ocf, capex, fcf, ownerEarnings };
}

export function buildFcfBridge(model: FinancialModel, yearIndex: number): FcfBridge | null {
  if (yearIndex < 0 || yearIndex >= model.periods.length) return null;
  const year = model.periods[yearIndex].fy;
  const ocf = get(model.cashFlow, "Operating Cash Flow")[yearIndex] ?? null;
  const capex = get(model.cashFlow, "CapEx")[yearIndex] ?? null;
  const ni = get(model.incomeStatement, "Net Income")[yearIndex] ?? null;
  const da = get(model.cashFlow, "Depreciation & Amortization")[yearIndex] ?? null;
  const sbc = get(model.cashFlow, "Stock-Based Compensation")[yearIndex] ?? null;
  const fcf = ocf !== null && capex !== null ? ocf - capex : null;
  // Implied ΔWC so that NI + D&A + SBC + ΔWC = OCF
  let wc: number | null = null;
  if (ocf !== null && ni !== null) {
    wc = ocf - ni - (da ?? 0) - (sbc ?? 0);
  }
  return {
    year,
    netIncome: ni,
    depreciationAmortization: da,
    stockBasedComp: sbc,
    changeInWorkingCapital: wc,
    capex: capex,
    fcf,
    ocf,
  };
}
