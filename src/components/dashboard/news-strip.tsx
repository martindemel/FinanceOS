"use client";
import type { NewsItem } from "@/lib/news";
import { ExternalLink, Newspaper } from "lucide-react";

export function NewsStrip({ news }: { news: NewsItem[] }) {
  if (!news || news.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card/50 p-4 text-center text-sm text-muted-foreground">
        <Newspaper className="mx-auto mb-1 h-4 w-4" />
        No recent news — Finnhub key not set or no headlines in the last 30 days.
      </div>
    );
  }
  return (
    <div className="flex gap-3 overflow-x-auto pb-1">
      {news.slice(0, 10).map((n, i) => (
        <a
          key={i}
          href={n.url}
          target="_blank"
          rel="noreferrer"
          className="min-w-[260px] max-w-[280px] shrink-0 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-muted"
        >
          <div className="mb-1 flex items-center justify-between gap-1.5 text-[10px] text-muted-foreground">
            <span className="truncate font-medium">{n.source}</span>
            <span className="tabular font-mono">{n.datetime.slice(0, 10)}</span>
          </div>
          <p className="line-clamp-3 text-sm leading-snug">{n.headline}</p>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-[var(--brand-600)]">
            Read <ExternalLink className="h-3 w-3" />
          </span>
        </a>
      ))}
    </div>
  );
}
