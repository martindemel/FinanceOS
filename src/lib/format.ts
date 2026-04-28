export type Unit = "usd" | "billions" | "millions";

const BILLION = 1_000_000_000;
const MILLION = 1_000_000;

export function formatMoney(value: number | null | undefined, unit: Unit = "billions"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (unit === "billions") {
    return `${sign}$${(abs / BILLION).toLocaleString(undefined, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })}B`;
  }
  if (unit === "millions") {
    return `${sign}$${(abs / MILLION).toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    })}M`;
  }
  // usd — smart scaling
  if (abs >= BILLION) return `${sign}$${(abs / BILLION).toFixed(2)}B`;
  if (abs >= MILLION) return `${sign}$${(abs / MILLION).toFixed(1)}M`;
  return `${sign}$${abs.toLocaleString()}`;
}

export function formatCompactMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatDelta(
  current: number | null | undefined,
  previous: number | null | undefined,
): { pct: number | null; abs: number | null; sign: "pos" | "neg" | "flat" } {
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    previous === 0 ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous)
  ) {
    return { pct: null, abs: null, sign: "flat" };
  }
  const abs = current - previous;
  const pct = abs / Math.abs(previous);
  const sign: "pos" | "neg" | "flat" =
    Math.abs(pct) < 0.0005 ? "flat" : pct > 0 ? "pos" : "neg";
  return { pct, abs, sign };
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatRatio(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export function formatMultiple(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toFixed(1)}×`;
}

export function formatBasisPoints(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value >= 0 ? "+" : ""}${Math.round(value * 10000)} bps`;
}

export function cagr(startValue: number, endValue: number, years: number): number | null {
  if (
    !Number.isFinite(startValue) ||
    !Number.isFinite(endValue) ||
    startValue <= 0 ||
    years <= 0 ||
    endValue <= 0
  ) {
    return null;
  }
  return Math.pow(endValue / startValue, 1 / years) - 1;
}
