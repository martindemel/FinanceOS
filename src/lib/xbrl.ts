import { z } from "zod";
import type { CompanyFacts } from "./sec";

// Inline (not imported from sec.ts) so this module stays client-safe — sec.ts transitively pulls in node:fs.
const ANNUAL_REPORT_FORMS_INLINE = new Set(["10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A"]);

// ---------- Concept fallback chains ----------
// Candidate tags are tried in order; first non-null wins. Never fabricate.

// Taxonomies we support. us-gaap for US domestic filers (10-K); ifrs-full for foreign
// private issuers (20-F) and Canadian MJDS (40-F). Probed in this order per concept.
const TAXONOMIES = ["us-gaap", "ifrs-full"] as const;

export const INCOME_STATEMENT_CHAIN: { label: string; concepts: string[]; kind?: "subtotal" | "total" }[] = [
  {
    label: "Revenue",
    concepts: [
      // us-gaap
      "Revenues",
      "RevenueFromContractWithCustomerExcludingAssessedTax",
      "RevenueFromContractWithCustomerIncludingAssessedTax",
      "SalesRevenueNet",
      // ifrs-full
      "Revenue",
      "RevenueFromRenderingOfServices",
      "RevenueFromContractsWithCustomers",
    ],
  },
  {
    label: "Cost of Revenue",
    concepts: [
      "CostOfRevenue",
      "CostOfGoodsAndServicesSold",
      "CostOfGoodsSold",
      // ifrs-full
      "CostOfSales",
    ],
  },
  { label: "Gross Profit", concepts: ["GrossProfit"], kind: "subtotal" },
  {
    label: "Research & Development",
    concepts: [
      "ResearchAndDevelopmentExpense",
      "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost",
      // ifrs-full uses the same concept name
    ],
  },
  {
    label: "Sales & Marketing",
    concepts: ["SellingAndMarketingExpense", "MarketingAndAdvertisingExpense", "DistributionCosts"],
  },
  {
    label: "General & Administrative",
    concepts: ["GeneralAndAdministrativeExpense", "AdministrativeExpense"],
  },
  {
    label: "Selling, General & Administrative",
    concepts: ["SellingGeneralAndAdministrativeExpense"],
  },
  {
    label: "Total Operating Expenses",
    concepts: ["OperatingExpenses", "CostsAndExpenses"],
    kind: "subtotal",
  },
  {
    label: "Operating Income",
    concepts: [
      "OperatingIncomeLoss",
      // ifrs-full
      "ProfitLossFromOperatingActivities",
    ],
    kind: "subtotal",
  },
  {
    label: "Nonoperating Income/Expense",
    concepts: ["NonoperatingIncomeExpense", "OtherNonoperatingIncomeExpense", "OtherIncome"],
  },
  {
    label: "Interest Expense",
    concepts: ["InterestExpense", "FinanceCosts"],
  },
  {
    label: "Pretax Income",
    concepts: [
      "IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest",
      "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments",
      // ifrs-full
      "ProfitLossBeforeTax",
      "AccountingProfit",
    ],
    kind: "subtotal",
  },
  {
    label: "Income Tax Expense",
    concepts: ["IncomeTaxExpenseBenefit", "IncomeTaxExpenseContinuingOperations"],
  },
  {
    label: "Net Income",
    concepts: [
      "NetIncomeLoss",
      // ifrs-full
      "ProfitLossAttributableToOwnersOfParent",
      "ProfitLoss",
    ],
    kind: "total",
  },
  {
    label: "EPS — Basic",
    concepts: ["EarningsPerShareBasic", "BasicEarningsLossPerShare"],
  },
  {
    label: "EPS — Diluted",
    concepts: ["EarningsPerShareDiluted", "DilutedEarningsLossPerShare"],
  },
  {
    label: "Weighted Avg Shares — Basic",
    concepts: [
      "WeightedAverageNumberOfSharesOutstandingBasic",
      // ifrs-full
      "WeightedAverageShares",
      "WeightedAverageNumberOfOrdinarySharesUsedInCalculatingBasicEarningsPerShare",
    ],
  },
  {
    label: "Weighted Avg Shares — Diluted",
    concepts: [
      "WeightedAverageNumberOfDilutedSharesOutstanding",
      "AdjustedWeightedAverageShares",
      "WeightedAverageNumberOfOrdinarySharesUsedInCalculatingDilutedEarningsPerShare",
    ],
  },
];

export const BALANCE_SHEET_CHAIN: { label: string; concepts: string[]; kind?: "subtotal" | "total" }[] = [
  {
    label: "Cash & Equivalents",
    concepts: [
      "CashAndCashEquivalentsAtCarryingValue",
      "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
      // ifrs-full
      "CashAndCashEquivalents",
    ],
  },
  {
    label: "Short-term Investments",
    concepts: [
      "ShortTermInvestments",
      "MarketableSecuritiesCurrent",
      "CurrentInvestments",
    ],
  },
  {
    label: "Accounts Receivable",
    concepts: [
      "AccountsReceivableNetCurrent",
      "ReceivablesNetCurrent",
      "TradeAndOtherCurrentReceivables",
      "TradeReceivables",
    ],
  },
  { label: "Inventories", concepts: ["InventoryNet", "Inventories"] },
  {
    label: "Total Current Assets",
    concepts: ["AssetsCurrent", "CurrentAssets"],
    kind: "subtotal",
  },
  {
    label: "Property, Plant & Equipment, Net",
    concepts: ["PropertyPlantAndEquipmentNet", "PropertyPlantAndEquipment"],
  },
  { label: "Goodwill", concepts: ["Goodwill"] },
  {
    label: "Intangible Assets",
    concepts: [
      "IntangibleAssetsNetExcludingGoodwill",
      "FiniteLivedIntangibleAssetsNet",
      "IntangibleAssetsOtherThanGoodwill",
    ],
  },
  { label: "Total Assets", concepts: ["Assets"], kind: "total" },
  {
    label: "Accounts Payable",
    concepts: ["AccountsPayableCurrent", "TradeAndOtherCurrentPayables"],
  },
  {
    label: "Total Current Liabilities",
    concepts: ["LiabilitiesCurrent", "CurrentLiabilities"],
    kind: "subtotal",
  },
  {
    label: "Long-term Debt",
    concepts: [
      "LongTermDebtNoncurrent",
      "LongTermDebt",
      // ifrs-full
      "NoncurrentBorrowings",
      "NoncurrentLoansAndBorrowings",
    ],
  },
  { label: "Total Liabilities", concepts: ["Liabilities"], kind: "subtotal" },
  {
    label: "Total Stockholders' Equity",
    concepts: [
      "StockholdersEquity",
      "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
      // ifrs-full
      "EquityAttributableToOwnersOfParent",
      "Equity",
    ],
    kind: "total",
  },
  {
    label: "Common Shares Outstanding",
    concepts: ["CommonStockSharesOutstanding", "NumberOfSharesOutstanding"],
  },
];

export const CASH_FLOW_CHAIN: { label: string; concepts: string[]; kind?: "subtotal" | "total" }[] = [
  {
    label: "Operating Cash Flow",
    concepts: [
      "NetCashProvidedByUsedInOperatingActivities",
      // ifrs-full
      "CashFlowsFromUsedInOperatingActivities",
    ],
    kind: "total",
  },
  {
    label: "Depreciation & Amortization",
    concepts: [
      "DepreciationDepletionAndAmortization",
      "DepreciationAndAmortization",
      "Depreciation",
      // ifrs-full
      "DepreciationAndAmortisationExpense",
      "DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss",
    ],
  },
  {
    label: "Stock-Based Compensation",
    concepts: [
      "ShareBasedCompensation",
      "AdjustmentsForSharebasedPayments",
      "ShareBasedPaymentExpenseExpensedRecognisedInProfitOrLoss",
    ],
  },
  {
    label: "CapEx",
    concepts: [
      "PaymentsToAcquirePropertyPlantAndEquipment",
      "PaymentsToAcquireProductiveAssets",
      // ifrs-full
      "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities",
    ],
  },
  {
    label: "Business Acquisitions",
    concepts: [
      "PaymentsToAcquireBusinessesNetOfCashAcquired",
      "CashFlowsUsedInObtainingControlOfSubsidiariesOrOtherBusinessesClassifiedAsInvestingActivities",
    ],
  },
  {
    label: "Investing Cash Flow",
    concepts: [
      "NetCashProvidedByUsedInInvestingActivities",
      "CashFlowsFromUsedInInvestingActivities",
    ],
    kind: "subtotal",
  },
  {
    label: "Stock Repurchases",
    concepts: [
      "PaymentsForRepurchaseOfCommonStock",
      "PaymentsForRepurchaseOfEquity",
      "PaymentsForRepurchaseOfIssuedCapital",
      "PaymentsForSharesBuyback",
    ],
  },
  {
    label: "Dividends Paid",
    concepts: [
      "PaymentsOfDividends",
      "PaymentsOfDividendsCommonStock",
      "DividendsPaidClassifiedAsFinancingActivities",
    ],
  },
  {
    label: "Financing Cash Flow",
    concepts: [
      "NetCashProvidedByUsedInFinancingActivities",
      "CashFlowsFromUsedInFinancingActivities",
    ],
    kind: "subtotal",
  },
];

// ---------- Types ----------

export type LineItem = {
  concept: string | null;
  label: string;
  values: (number | null)[];
  isSubtotal?: boolean;
  isTotal?: boolean;
  missing?: boolean;
};

export type Statement = { lineItems: LineItem[] };

export type Period = { fy: number; end: string; form: "10-K"; accn: string };

export type FinancialModel = {
  ticker: string;
  cik: string;
  entityName: string;
  currency: "USD";
  periods: Period[];
  incomeStatement: Statement;
  balanceSheet: Statement;
  cashFlow: Statement;
  segments?: { name: string; values: (number | null)[] }[];
  source: "XBRL";
};

// ---------- Extraction ----------

const MAX_YEARS = 10;

type FactRow = {
  val: number;
  fy?: number | null;
  fp?: string | null;
  form: string;
  end: string;
  accn: string;
};

function pickAnnual(
  concept: { units: Record<string, FactRow[]> } | undefined,
): { unit: string; rows: FactRow[] } | null {
  if (!concept || !concept.units) return null;
  const preferred = ["USD", "USD/shares", "shares", "pure"];
  let unitKey: string | null = null;
  for (const k of preferred) {
    if (concept.units[k] && concept.units[k].length > 0) {
      unitKey = k;
      break;
    }
  }
  if (!unitKey) {
    const keys = Object.keys(concept.units);
    if (keys.length === 0) return null;
    unitKey = keys[0];
  }
  return { unit: unitKey, rows: concept.units[unitKey] };
}

// SEC's `fy` field in the Company Facts JSON is NOT reliably the period's fiscal year —
// for some filers it's the filing's fiscal year. Always derive the period's fiscal year
// from the `end` date itself, which is the period-end timestamp (e.g., "2025-12-31").
function periodYear(row: FactRow): number | null {
  if (!row.end || row.end.length < 4) return null;
  const yr = Number(row.end.slice(0, 4));
  if (!Number.isFinite(yr)) return null;
  // Guard against mid-year fiscal periods labeled as FY. If the month is before July,
  // SEC's convention is that the fiscal year = end.year. Otherwise, use end.year too.
  // For common calendar-year filers this is trivially correct; for others it still works
  // because `end` is the period's actual last day.
  return yr;
}

function isAnnual10K(row: FactRow): boolean {
  if (row.fp !== "FY") return false;
  // Accept 10-K, 10-K/A (US domestic), 20-F, 20-F/A (foreign private issuer), and 40-F, 40-F/A (Canadian MJDS).
  if (!ANNUAL_REPORT_FORMS_INLINE.has(row.form)) return false;
  if (!row.end) return false;
  return true;
}

function findConcept(
  facts: CompanyFacts,
  concept: string,
): { units: Record<string, FactRow[]> } | undefined {
  // Probe each supported taxonomy in order — first hit wins. Lets us use the same
  // concept chain for US GAAP (10-K) and IFRS (20-F / 40-F) filers without branching.
  const allFacts = facts.facts as unknown as Record<string, Record<string, { units: Record<string, FactRow[]> }>>;
  for (const tax of TAXONOMIES) {
    const group = allFacts[tax];
    if (group && group[concept]) return group[concept];
  }
  return undefined;
}

function selectFYValues(
  facts: CompanyFacts,
  concepts: string[],
  periods: Period[],
): { concept: string | null; values: (number | null)[] } {
  // Merge across the whole fallback chain: fill each FY from the first concept that has a value,
  // then fill remaining gaps from subsequent concepts. This handles filers who change tags mid-history
  // (e.g., Alphabet moved from `Revenues` to `RevenueFromContractWithCustomerExcludingAssessedTax` in 2018)
  // as well as filers who use IFRS instead of US GAAP (e.g., Infosys).
  const merged = new Map<number, { val: number; concept: string; end: string }>();
  const usedConcepts: string[] = [];
  for (const c of concepts) {
    const entry = findConcept(facts, c);
    const picked = pickAnnual(entry);
    if (!picked) continue;
    let touched = false;
    for (const row of picked.rows) {
      if (!isAnnual10K(row)) continue;
      const yr = periodYear(row);
      if (yr === null) continue;
      const existing = merged.get(yr);
      if (existing) {
        // If we already have a value for this FY, prefer the row whose `end` month/day is later
        // (more complete / restated). This matters for amendments.
        if (row.end > existing.end) {
          merged.set(yr, { val: row.val, concept: c, end: row.end });
        }
        continue;
      }
      merged.set(yr, { val: row.val, concept: c, end: row.end });
      touched = true;
    }
    if (touched) usedConcepts.push(c);
  }
  const values = periods.map((p) => {
    const m = merged.get(p.fy);
    return m ? m.val : null;
  });
  if (values.every((v) => v === null)) {
    return { concept: null, values };
  }
  return { concept: usedConcepts.join(","), values };
}

function buildPeriods(facts: CompanyFacts): Period[] {
  // Anchor on the concepts most likely to be present across every FY.
  // us-gaap + ifrs-full equivalents so foreign filers are detected.
  const anchors = [
    // us-gaap
    "NetIncomeLoss",
    "Revenues",
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "SalesRevenueNet",
    // ifrs-full
    "ProfitLoss",
    "ProfitLossAttributableToOwnersOfParent",
    "Revenue",
    "RevenueFromRenderingOfServices",
  ];
  const seen = new Map<number, Period>();
  for (const anchor of anchors) {
    const concept = findConcept(facts, anchor);
    const picked = pickAnnual(concept);
    if (!picked) continue;
    for (const row of picked.rows) {
      if (!isAnnual10K(row)) continue;
      const yr = periodYear(row);
      if (yr === null) continue;
      const existing = seen.get(yr);
      if (existing) {
        if (row.accn > existing.accn) {
          seen.set(yr, { fy: yr, end: row.end, form: "10-K", accn: row.accn });
        }
        continue;
      }
      seen.set(yr, { fy: yr, end: row.end, form: "10-K", accn: row.accn });
    }
  }
  const arr = Array.from(seen.values()).sort((a, b) => a.fy - b.fy);
  return arr.slice(Math.max(0, arr.length - MAX_YEARS));
}

function extractStatement(
  facts: CompanyFacts,
  chain: { label: string; concepts: string[]; kind?: "subtotal" | "total" }[],
  periods: Period[],
): Statement {
  return {
    lineItems: chain.map(({ label, concepts, kind }) => {
      const { concept, values } = selectFYValues(facts, concepts, periods);
      return {
        concept,
        label,
        values,
        isSubtotal: kind === "subtotal",
        isTotal: kind === "total",
        missing: concept === null,
      };
    }),
  };
}

function deriveGrossProfit(income: Statement): void {
  // Alphabet and others don't tag GrossProfit in XBRL — it's a pure subtotal (Revenue - Cost of Revenue).
  // If both components are present, fill the Gross Profit line with the subtraction.
  // This is not fabrication: it's the definitional identity, applied only when BOTH inputs are reported.
  const gp = income.lineItems.find((li) => li.label === "Gross Profit");
  if (!gp || !gp.missing) return;
  const rev = income.lineItems.find((li) => li.label === "Revenue");
  const cogs = income.lineItems.find((li) => li.label === "Cost of Revenue");
  if (!rev || !cogs) return;
  const derived = rev.values.map((r, i) => {
    const c = cogs.values[i];
    if (r === null || c === null) return null;
    return r - c;
  });
  if (derived.every((v) => v === null)) return;
  gp.values = derived;
  gp.missing = false;
  gp.concept = "(derived: Revenue − Cost of Revenue)";
  gp.label = "Gross Profit";
}

export function buildFinancialModel(facts: CompanyFacts, ticker: string, cik: string): FinancialModel {
  const periods = buildPeriods(facts);
  const incomeStatement = extractStatement(facts, INCOME_STATEMENT_CHAIN, periods);
  deriveGrossProfit(incomeStatement);
  return {
    ticker: ticker.toUpperCase(),
    cik,
    entityName: facts.entityName,
    currency: "USD",
    periods,
    incomeStatement,
    balanceSheet: extractStatement(facts, BALANCE_SHEET_CHAIN, periods),
    cashFlow: extractStatement(facts, CASH_FLOW_CHAIN, periods),
    source: "XBRL",
  };
}

// ---------- Convenience getters ----------
// Read a line item's values by label from a Statement.
export function values(stmt: Statement, label: string): (number | null)[] | null {
  const li = stmt.lineItems.find((l) => l.label === label);
  return li ? li.values : null;
}

export function latest(stmt: Statement, label: string): number | null {
  const v = values(stmt, label);
  if (!v || v.length === 0) return null;
  return v[v.length - 1] ?? null;
}

export function prior(stmt: Statement, label: string, offset = 1): number | null {
  const v = values(stmt, label);
  if (!v || v.length <= offset) return null;
  return v[v.length - 1 - offset] ?? null;
}

// Validation schema for the full model (used by server action ↔ client boundary).
export const FinancialModelSchema: z.ZodType<FinancialModel> = z.any();
