"use client";
import type { Analysis } from "@/lib/analysis";
import { formatPercent } from "@/lib/format";

export function DcfSensitivity({
  analysis,
  id = "chart-dcf-sensitivity",
}: {
  analysis: Analysis;
  id?: string;
}) {
  const s = analysis.valuation.sensitivity;
  const price = analysis.valuation.trailing.price;
  if (!s) {
    return (
      <div className="flex min-h-[220px] items-center justify-center text-sm text-muted-foreground">
        DCF sensitivity unavailable — missing inputs.
      </div>
    );
  }
  const all = s.values.flat().filter((v): v is number => v !== null);
  const min = Math.min(...all);
  const max = Math.max(...all);
  function colorFor(v: number | null): string {
    if (v === null) return "var(--muted)";
    if (price === null || price === 0) {
      const t = (v - min) / Math.max(max - min, 0.0001);
      const light = 95 - 35 * t;
      return `oklch(${light}% 0.07 210)`;
    }
    const rel = (v - price) / price;
    if (rel > 0.25) return "color-mix(in oklch, var(--pos-600) 38%, var(--card))";
    if (rel > 0.1) return "color-mix(in oklch, var(--pos-600) 22%, var(--card))";
    if (rel > -0.1) return "var(--muted)";
    if (rel > -0.25) return "color-mix(in oklch, var(--neg-600) 22%, var(--card))";
    return "color-mix(in oklch, var(--neg-600) 38%, var(--card))";
  }
  return (
    <div id={id} className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-xs">
        <thead>
          <tr>
            <th className="p-2 text-left font-medium text-muted-foreground">WACC ↓ / Term g →</th>
            {s.terminalGrowths.map((g) => (
              <th key={g} className="p-2 text-center font-medium text-muted-foreground">
                {formatPercent(g, 1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.waccs.map((w, i) => (
            <tr key={w}>
              <td className="p-2 text-right font-medium text-muted-foreground">{formatPercent(w, 2)}</td>
              {s.terminalGrowths.map((_, j) => {
                const v = s.values[i][j];
                return (
                  <td
                    key={j}
                    className="tabular border border-border p-2 text-center font-mono"
                    style={{ backgroundColor: colorFor(v) }}
                  >
                    {v === null ? "—" : `$${v.toFixed(0)}`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {price !== null ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Colored relative to current price $
          <span className="tabular font-mono">{price.toFixed(2)}</span>. Each cell is intrinsic value per share.
        </p>
      ) : null}
    </div>
  );
}
