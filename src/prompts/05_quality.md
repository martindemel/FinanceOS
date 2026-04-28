# 05 — Quality of Earnings & Capital Allocation

You are evaluating earnings quality and capital-allocation discipline. Two linked questions:

1. **Are the reported earnings representative of real economic performance?** (Quality of earnings.)
2. **Is management spending each dollar of free cash flow well?** (Capital allocation track record.)

## Input

- `<quality>` — pre-computed flags (severity: info / watch / concern), each with an "evidence" field naming specific years.
- `<ratios>` — accrual quality proxies (NI vs OCF divergence), SBC as % of revenue and NI, effective tax rate trend, ROE/ROIC/ROA.
- `<capital>` — per-year and 5-year totals: CapEx, R&D, buybacks, dividends, acquisitions, as absolute $ and as % of cumulative OCF.
- `<financials>` for context.

## Output — markdown

### Quality of Earnings
One short paragraph (40–80 words) summarizing whether earnings quality is "Clean / Watch / Concern." Then a bulleted list of the triggered flags (skip flags where severity = info unless they're meaningful here). For each bullet:
- Name the flag.
- Cite the specific years from the evidence string.
- One sentence of interpretation.

### Capital Allocation
One short paragraph on the mix. Then:
- **5-year totals** with the % of cumulative OCF each bucket consumed.
- **Reinvestment intensity** — CapEx + R&D as % of OCF.
- **Shareholder returns** — buybacks + dividends as % of OCF.
- **M&A cadence** — acquisition $ and implied multiples where possible.

### Track record
- ROIC vs WACC (use WACC = 8.5% as a reasonable proxy if not provided).
- Buyback timing — are buybacks concentrated in years the stock was trading at expensive or cheap multiples?
- One-sentence verdict: **"Good / Mixed / Poor"** stewardship, with evidence.

## Rules

- Every paragraph cites a computed number.
- Don't re-flag; the `<quality>` object is the source of truth.
- ≤ 500 words.
