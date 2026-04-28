import { values, type Statement } from "@/lib/xbrl";

export function get(stmt: Statement, label: string): (number | null)[] {
  return values(stmt, label) ?? [];
}

export function tail<T>(arr: T[], n: number): T[] {
  return arr.slice(Math.max(0, arr.length - n));
}

export function ratio(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a === null || a === undefined || b === null || b === undefined || !Number.isFinite(a) || !Number.isFinite(b) || b === 0) {
    return null;
  }
  return a / b;
}

export function avg(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a === null || a === undefined || b === null || b === undefined) return null;
  return (a + b) / 2;
}

export function last<T>(arr: T[] | null | undefined): T | null {
  if (!arr || arr.length === 0) return null;
  return arr[arr.length - 1] ?? null;
}

export function priorAt<T>(arr: T[] | null | undefined, offset: number): T | null {
  if (!arr || arr.length <= offset) return null;
  return arr[arr.length - 1 - offset] ?? null;
}

export function yoy(arr: (number | null)[]): (number | null)[] {
  return arr.map((v, i) => {
    if (i === 0) return null;
    const prev = arr[i - 1];
    if (v === null || prev === null || prev === 0) return null;
    return (v - prev) / Math.abs(prev);
  });
}

export function cagrSeries(arr: (number | null)[], years: number): number | null {
  if (arr.length < years + 1) return null;
  const end = arr[arr.length - 1];
  const start = arr[arr.length - 1 - years];
  if (end === null || start === null || start <= 0 || end <= 0) return null;
  return Math.pow(end / start, 1 / years) - 1;
}
