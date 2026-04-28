// Curated peer map. Users can edit downstream; defaults cover the most-requested tickers.

export const PEER_MAP: Record<string, string[]> = {
  GOOG: ["MSFT", "META", "AAPL", "AMZN"],
  GOOGL: ["MSFT", "META", "AAPL", "AMZN"],
  MSFT: ["GOOG", "ORCL", "CRM", "AAPL"],
  AAPL: ["GOOG", "MSFT", "META"],
  NVDA: ["AMD", "INTC", "AVGO"],
  META: ["GOOG", "SNAP", "PINS"],
  AMZN: ["GOOG", "MSFT", "WMT"],
  TSLA: ["F", "GM", "RIVN"],
  ORCL: ["MSFT", "GOOG", "CRM"],
  CRM: ["MSFT", "GOOG", "ORCL"],
  AMD: ["NVDA", "INTC", "AVGO"],
};

export function getPeers(ticker: string): string[] {
  return PEER_MAP[ticker.toUpperCase()] ?? [];
}
