import type { FinancialModel } from "@/lib/xbrl";
import { get } from "./helpers";

export type CapitalAllocationYear = {
  year: number;
  capex: number | null;
  rd: number | null;
  buybacks: number | null;
  dividends: number | null;
  acquisitions: number | null;
  ocf: number | null;
};

export type CapitalAllocation = {
  byYear: CapitalAllocationYear[];
  fiveYearTotals: {
    capex: number;
    rd: number;
    buybacks: number;
    dividends: number;
    acquisitions: number;
    cumulativeOcf: number;
    pctOfOcf: {
      capex: number | null;
      rd: number | null;
      buybacks: number | null;
      dividends: number | null;
      acquisitions: number | null;
    };
  };
};

export function computeCapitalAllocation(model: FinancialModel): CapitalAllocation {
  const years = model.periods.map((p) => p.fy);
  const capex = get(model.cashFlow, "CapEx");
  const rd = get(model.incomeStatement, "Research & Development");
  const buybacks = get(model.cashFlow, "Stock Repurchases");
  const dividends = get(model.cashFlow, "Dividends Paid");
  const acq = get(model.cashFlow, "Business Acquisitions");
  const ocf = get(model.cashFlow, "Operating Cash Flow");

  const byYear = years.map<CapitalAllocationYear>((y, i) => ({
    year: y,
    capex: capex[i],
    rd: rd[i],
    buybacks: buybacks[i],
    dividends: dividends[i],
    acquisitions: acq[i],
    ocf: ocf[i],
  }));
  const lastN = byYear.slice(-5);
  const totalCapex = sum(lastN.map((y) => y.capex));
  const totalRd = sum(lastN.map((y) => y.rd));
  const totalBuybacks = sum(lastN.map((y) => y.buybacks));
  const totalDiv = sum(lastN.map((y) => y.dividends));
  const totalAcq = sum(lastN.map((y) => y.acquisitions));
  const cumulativeOcf = sum(lastN.map((y) => y.ocf));
  const pct = (n: number): number | null =>
    cumulativeOcf > 0 ? n / cumulativeOcf : null;
  return {
    byYear,
    fiveYearTotals: {
      capex: totalCapex,
      rd: totalRd,
      buybacks: totalBuybacks,
      dividends: totalDiv,
      acquisitions: totalAcq,
      cumulativeOcf,
      pctOfOcf: {
        capex: pct(totalCapex),
        rd: pct(totalRd),
        buybacks: pct(totalBuybacks),
        dividends: pct(totalDiv),
        acquisitions: pct(totalAcq),
      },
    },
  };
}

function sum(xs: (number | null)[]): number {
  return xs.reduce<number>((acc, v) => acc + (v ?? 0), 0);
}
