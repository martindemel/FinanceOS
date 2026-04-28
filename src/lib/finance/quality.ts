import type { FinancialModel } from "@/lib/xbrl";
import { get } from "./helpers";

export type Severity = "info" | "watch" | "concern";

export type QualityFlag = {
  id: string;
  title: string;
  severity: Severity;
  description: string;
  evidence: string;
};

export function computeQualityFlags(model: FinancialModel): QualityFlag[] {
  const flags: QualityFlag[] = [];
  const ni = get(model.incomeStatement, "Net Income");
  const ocf = get(model.cashFlow, "Operating Cash Flow");
  const sbc = get(model.cashFlow, "Stock-Based Compensation");
  const pretax = get(model.incomeStatement, "Pretax Income");
  const tax = get(model.incomeStatement, "Income Tax Expense");
  const assets = get(model.balanceSheet, "Total Assets");
  const goodwill = get(model.balanceSheet, "Goodwill");
  const ltd = get(model.balanceSheet, "Long-term Debt");
  const equity = get(model.balanceSheet, "Total Stockholders' Equity");
  const da = get(model.cashFlow, "Depreciation & Amortization");
  const years = model.periods.map((p) => p.fy);

  // 1. NI vs OCF divergence (> 20% in 2+ of last 5 years)
  const last5 = Array.from({ length: Math.min(5, years.length) }, (_, k) => years.length - 1 - k).reverse();
  const divergent: number[] = [];
  for (const i of last5) {
    const n = ni[i];
    const o = ocf[i];
    if (n === null || o === null || Math.abs(n) < 1) continue;
    const diff = Math.abs(n - o) / Math.max(Math.abs(n), 1);
    if (diff > 0.2) divergent.push(years[i]);
  }
  if (divergent.length >= 2) {
    flags.push({
      id: "ni-ocf-divergence",
      title: "Accrual quality watch",
      severity: "watch",
      description:
        "Net income and operating cash flow diverge by >20% in multiple years — worth checking accrual quality.",
      evidence: `Divergent years: ${divergent.join(", ")}.`,
    });
  }

  // 2. SBC intensity (> 15% of NI in 3+ of last 5 years)
  const highSbc: number[] = [];
  for (const i of last5) {
    const s = sbc[i];
    const n = ni[i];
    if (s === null || n === null || n <= 0) continue;
    if (s / n > 0.15) highSbc.push(years[i]);
  }
  if (highSbc.length >= 3) {
    flags.push({
      id: "sbc-intensity",
      title: "Dilution/SBC intensity high",
      severity: "watch",
      description:
        "Stock-based comp exceeds 15% of net income in 3+ of the last 5 years — material dilution risk.",
      evidence: `Years: ${highSbc.join(", ")}.`,
    });
  }

  // 3. Effective tax rate change > 500 bps YoY
  if (last5.length >= 2) {
    for (let k = 1; k < last5.length; k++) {
      const i = last5[k];
      const iPrev = last5[k - 1];
      const r = pretax[i] && tax[i] ? tax[i]! / pretax[i]! : null;
      const rP = pretax[iPrev] && tax[iPrev] ? tax[iPrev]! / pretax[iPrev]! : null;
      if (r === null || rP === null) continue;
      if (Math.abs(r - rP) > 0.05) {
        flags.push({
          id: `tax-anomaly-${years[i]}`,
          title: "Tax-rate anomaly",
          severity: "info",
          description:
            "Effective tax rate moved >500 bps year-over-year — may reflect one-off items or jurisdictional mix changes.",
          evidence: `${years[iPrev]}: ${(rP * 100).toFixed(1)}% → ${years[i]}: ${(r * 100).toFixed(1)}%.`,
        });
        break;
      }
    }
  }

  // 4. Negative OCF in any of last 5 years
  const negOcf: number[] = [];
  for (const i of last5) {
    const o = ocf[i];
    if (o !== null && o < 0) negOcf.push(years[i]);
  }
  if (negOcf.length > 0) {
    flags.push({
      id: "negative-ocf",
      title: "Operating cash flow has been negative",
      severity: "concern",
      description:
        "Operating cash flow was negative in at least one of the last 5 fiscal years — investigate working-capital or accrual swings.",
      evidence: `Years: ${negOcf.join(", ")}.`,
    });
  }

  // 5. Goodwill > 40% of assets
  const lastIdx = years.length - 1;
  const g = goodwill[lastIdx];
  const a = assets[lastIdx];
  if (g !== null && a !== null && a > 0 && g / a > 0.4) {
    flags.push({
      id: "goodwill-heavy",
      title: "Goodwill-heavy balance sheet",
      severity: "watch",
      description:
        "Goodwill exceeds 40% of total assets — watch for impairment risk if acquired units underperform.",
      evidence: `Goodwill = ${((g / a) * 100).toFixed(1)}% of total assets in FY${years[lastIdx]}.`,
    });
  }

  // 6. Leverage: D/E > 2.0 OR net debt > 3x EBITDA
  const d = ltd[lastIdx];
  const e = equity[lastIdx];
  if (d !== null && e !== null && e > 0 && d / e > 2.0) {
    flags.push({
      id: "high-leverage",
      title: "Leverage elevated",
      severity: "watch",
      description: "Long-term debt exceeds 2× equity — monitor interest coverage.",
      evidence: `Debt/Equity = ${(d / e).toFixed(2)}× in FY${years[lastIdx]}.`,
    });
  }
  // Net debt / EBITDA
  const opInc = get(model.incomeStatement, "Operating Income")[lastIdx];
  const daLast = da[lastIdx];
  const ebitda = opInc !== null || daLast !== null ? (opInc ?? 0) + (daLast ?? 0) : null;
  const cash = get(model.balanceSheet, "Cash & Equivalents")[lastIdx];
  const sti = get(model.balanceSheet, "Short-term Investments")[lastIdx];
  const nd = d !== null ? d - (cash ?? 0) - (sti ?? 0) : null;
  if (ebitda !== null && ebitda > 0 && nd !== null && nd > 0 && nd / ebitda > 3) {
    flags.push({
      id: "net-debt-ebitda",
      title: "Net debt / EBITDA > 3×",
      severity: "watch",
      description: "Net debt relative to EBITDA exceeds 3× — monitor refinancing risk.",
      evidence: `Net debt/EBITDA = ${(nd / ebitda).toFixed(2)}× in FY${years[lastIdx]}.`,
    });
  }

  if (flags.length === 0) {
    flags.push({
      id: "no-flags",
      title: "No quality flags triggered",
      severity: "info",
      description:
        "None of the standard quality-of-earnings heuristics were triggered on the last 5 fiscal years of filings.",
      evidence: `Checked NI/OCF divergence, SBC intensity, tax anomalies, negative OCF, goodwill share, and leverage.`,
    });
  }

  return flags;
}
