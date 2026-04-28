# FinanceOS — AI Equity Storytelling Dashboard

> Should I buy, hold, or sell this stock? FinanceOS reads the company's most recent **10-K** straight from SEC EDGAR, builds a 10-year three-statement model, runs six chained Claude prompts, and gives you a story-driven answer with a printable PDF report and a PowerPoint deck.

Default ticker: **GOOG** (Alphabet Inc.) — switch to any US-listed ticker via header search or `⌘K`.

---

## Screenshots

### Dashboard

The decision view: TLDR + BULF up top, then KPIs, charts, and the six AI narrative tabs.

![FinanceOS Dashboard](images/dashboard.png)

### Revenue Sankey

Where the money comes from and where it goes — segments → revenue → operating expenses → operating income, drawn directly from the 10-K's segment disclosure and income statement.

![Revenue Sankey](images/sankey.png)

---

## What it does

- **Pulls the latest 10-K** from SEC EDGAR (XBRL Company Facts JSON) — no manual data entry.
- **Builds a full three-statement model** for the last 10 fiscal years (income statement, balance sheet, cash flow).
- **Runs six Claude prompts** that turn the numbers into a narrative — YoY drivers, story, risks, valuation, earnings quality, and a Buy/Hold/Sell thesis.
- **Generates a 5-page PDF report** + a matching **PowerPoint deck** in one click.
- **Compares against curated peers** (e.g. GOOG vs. MSFT/META/AAPL/AMZN) on the same data pipeline.
- **Streams everything live** as Server-Sent Events — you watch the analysis happen.

Stateless. No database. No login. Cache lives on disk under `./cache/`.

---

## Quick start

```bash
pnpm install      # postinstall hook copies .env.example → .env.local
pnpm dev          # http://localhost:3000
```

If `ANTHROPIC_API_KEY` is missing, the app routes you to `/setup`. The wizard collects:

| Key | Required? | Purpose |
|---|---|---|
| **Anthropic API key** | required | LLM calls — [console.anthropic.com](https://console.anthropic.com/settings/keys) |
| **SEC contact email** | required | EDGAR returns 403 without a descriptive User-Agent |
| **Finnhub key** | optional | Live price + 30-day news — [finnhub.io](https://finnhub.io/register) |
| **Tavily key** | optional | "Find related coverage" web search — [tavily.com](https://tavily.com) |

Keys are written to `.env.local` and never committed (`.env*` is gitignored).

### Docker

```bash
docker compose up --build
```

Image bundles Chromium for Puppeteer (used for PDF + chart-PNG rendering). `./cache` is mounted so analyses persist across restarts.

---

## Architecture

```
 User
  │
  ▼
┌────────────────────────────────────────────────────────────┐
│  Next.js 16 App Router (src/app)                           │
│  ├── /           Dashboard (KPIs, charts, AI tabs)         │
│  ├── /setup      First-run wizard → writes .env.local      │
│  ├── /report     Print-ready 5-page + appendix HTML        │
│  ├── /charts/*   1600×900 chart pages for PPTX screenshots │
│  └── /api/…      analyze (SSE), analysis, report/pdf,      │
│                  report/pptx, ticker-search, filings, logs │
└────────────────────────────────────────────────────────────┘
  │                 │                  │              │
  ▼                 ▼                  ▼              ▼
┌──────────┐   ┌──────────────┐  ┌───────────┐  ┌──────────┐
│ SEC      │   │ Finnhub      │  │ Anthropic │  │ Tavily   │
│ EDGAR    │   │ quote        │  │ Sonnet 4.6│  │ web      │
│ XBRL +   │   │ + 30-day     │  │ + web_    │  │ search   │
│ 10-K     │   │ news         │  │ search    │  │ (opt.)   │
└──────────┘   └──────────────┘  └───────────┘  └──────────┘
        │             │                │
        └─────────────┼────────────────┘
                      ▼
           ./cache/ (JSON per {ticker}-{cik}-{accession})
```

- **Caching** — SEC facts 6h TTL · price 5 min · news 15 min · ticker index 24h.
- **Logging** — every Anthropic / SEC / Finnhub call appends to `./cache/{ticker}-llm.jsonl` with token counts and cost.

---

## The six AI prompts

Each lives as a markdown file in `src/prompts/`. They run sequentially through `/api/analyze` and stream back as Server-Sent Events.

| # | Prompt | web_search | Max tokens | What it produces |
|---|---|---|---|---|
| 1 | `01_yoy_drivers.md` | off | 4 000 | 5–7 material year-over-year deltas |
| 2 | `02_story.md` | off | 8 000 | TLDR + BULF + narrative arc |
| 3 | `03_risks.md` | **on** | 4 000 | 3–5 forward-looking risks with citation URLs |
| 4 | `04_valuation.md` | off | 5 000 | Cheap / fair / expensive read |
| 5 | `05_quality.md` | off | 4 000 | Earnings quality + capital allocation |
| 6 | `06_thesis.md` | **on** | 6 000 | Buy / Hold / Sell with scenario band |

Prompt caching is enabled on the large static context block — repeat analyses on the same filing cost a fraction of the first call.

---

## Switching tickers

- **Header search** — type a ticker or company name (fuzzy-matched via `company_tickers.json`).
- **⌘K palette** — `Switch ticker…` jumps to any cached ticker; new ones resolve via the ticker index.
- **`DEFAULT_TICKER` env var** — controls the dashboard's initial load (default `GOOG`).

The filing picker in the header lets you re-analyze any of the last 5 fiscal years. Everything is keyed by `{ticker}-{cik}-{accession}` so multiple tickers in one session never collide in cache.

---

## Peer multiples

Curated peer map at `src/lib/finance/peers.ts`:

```
GOOG → MSFT, META, AAPL, AMZN
MSFT → GOOG, ORCL, CRM, AAPL
AAPL → GOOG, MSFT, META
NVDA → AMD, INTC, AVGO
META → GOOG, SNAP, PINS
AMZN → GOOG, MSFT, WMT
TSLA → F, GM, RIVN
```

Edit `peers.ts` to change the set. Peer analyses share the SEC + price pipeline and cache instantly via TanStack Query.

---

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `⌘ K` | Open command palette |
| `T` | Toggle theme |
| `G R` | Generate PDF report |
| `G P` | Generate PowerPoint |
| `1`–`6` | Jump between AI narrative tabs |
| `U` | Cycle unit toggle ($B / $M / USD) |
| `P` | Toggle peer compare |
| `L` | Open request log drawer |
| `?` | Show this list |
| `Esc` | Close overlays |

---

## SEC rate limit

EDGAR enforces **10 requests per second** and requires a descriptive `User-Agent`. The app throttles via `p-throttle`, includes `SEC_USER_AGENT` on every request, and retries 429/503 with exponential backoff.

---

## Data integrity

- SEC filings are public domain. AI narrative paraphrases — **max 15 words per verbatim quote, max one quote per output**.
- Financial values come **only** from the SEC XBRL Company Facts JSON. Missing line items render a `missing` badge instead of fabricated numbers.
- Every factual claim cites either a computed value from the analysis object or a `web_search` URL.

---

## Tech stack

Claude Sonnet 4.6 · SEC EDGAR XBRL · Finnhub · Tavily · Next.js 16 · React 19 · shadcn/ui · TanStack Query · Recharts · Puppeteer · pptxgenjs · Tailwind 4 · TypeScript 5
