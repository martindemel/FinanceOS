"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Sparkles, Search, Moon, Sun, Settings, Command as CommandIcon, FileText, Presentation, Download } from "lucide-react";
import { useTheme } from "next-themes";
import { useUiStore } from "@/stores/ui-store";
import { TickerSearch } from "@/components/dashboard/ticker-search";
import { PeerToggle } from "@/components/dashboard/peer-toggle";
import { useQuery } from "@tanstack/react-query";
import type { TenKFiling } from "@/lib/sec";
import { cn } from "@/lib/utils";
import type { Unit } from "@/lib/format";

type FilingsResponse = {
  cik: string;
  ticker: string;
  name: string;
  filings: TenKFiling[];
};

export function Header({
  ticker,
  accession,
}: {
  ticker: string;
  accession?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { theme, setTheme } = useTheme();
  const { unit, setUnit, setCommandOpen, setShortcutsOpen } = useUiStore();
  const [searching, setSearching] = useState(false);

  const { data: filingsData } = useQuery({
    queryKey: ["filings", ticker],
    enabled: Boolean(ticker),
    queryFn: async (): Promise<FilingsResponse> => {
      const res = await fetch(`/api/filings?ticker=${ticker}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load filings");
      return res.json();
    },
  });

  const changeTicker = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      params.set("ticker", next);
      params.delete("accession");
      router.push(`${pathname}?${params.toString()}`);
    },
    [pathname, searchParams, router],
  );

  const changeAccession = useCallback(
    (next: string | null) => {
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      if (!next || next === "latest") params.delete("accession");
      else params.set("accession", next);
      router.push(`${pathname}?${params.toString()}`);
    },
    [pathname, searchParams, router],
  );

  const generatePdf = () => {
    window.location.href = `/api/report/pdf?ticker=${ticker}${accession ? `&accession=${accession}` : ""}`;
  };
  const generatePptx = () => {
    window.location.href = `/api/report/pptx?ticker=${ticker}${accession ? `&accession=${accession}` : ""}`;
  };

  const unitOptions: { value: Unit; label: string }[] = [
    { value: "billions", label: "$B" },
    { value: "millions", label: "$M" },
    { value: "usd", label: "USD" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-600)] text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="hidden flex-col leading-none sm:flex">
            <span className="text-sm font-semibold tracking-tight">
              {filingsData?.name ?? "AI Equity Storytelling"}
            </span>
            <span className="text-xs text-muted-foreground">
              {filingsData?.ticker ?? ticker} · AI-powered 10-K dashboard
            </span>
          </div>
        </Link>

        <div className="ml-2 flex-1">
          <Button
            variant="outline"
            size="lg"
            className="w-full max-w-xs justify-start gap-2 text-muted-foreground"
            onClick={() => setSearching(true)}
          >
            <Search className="h-4 w-4" />
            Search ticker
            <kbd className="ml-auto hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline">⌘K</kbd>
          </Button>
          <TickerSearch open={searching} onOpenChange={setSearching} onSelect={(t) => changeTicker(t)} />
        </div>

        <Select value={accession ?? "latest"} onValueChange={changeAccession}>
          <SelectTrigger className="h-9 w-32">
            <SelectValue placeholder="Fiscal year" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="latest">Latest</SelectItem>
            {filingsData?.filings.slice(0, 5).map((f) => (
              <SelectItem key={f.accession} value={f.accession}>
                FY{f.fiscalYear}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="hidden items-center gap-0 overflow-hidden rounded-lg border border-border md:inline-flex">
          {unitOptions.map((o, i) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setUnit(o.value)}
              className={cn(
                "px-2.5 py-1 text-xs font-medium transition-colors",
                unit === o.value
                  ? "bg-[var(--brand-600)] text-white"
                  : "bg-background text-muted-foreground hover:bg-muted",
                i > 0 && "border-l border-border",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>

        <PeerToggle ticker={ticker} />

        <Button
          variant="ghost"
          size="icon"
          aria-label="Toggle theme"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Open command palette"
          onClick={() => setCommandOpen(true)}
          className="hidden md:inline-flex"
        >
          <CommandIcon className="h-4 w-4" />
        </Button>

        <Button variant="ghost" size="icon" aria-label="Keyboard shortcuts" onClick={() => setShortcutsOpen(true)}>
          <span className="font-mono text-xs">?</span>
        </Button>

        <Link href="/setup" aria-label="Settings" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
          <Settings className="h-4 w-4" />
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={(props) => (
              <Button {...props} size="default" className="gap-2">
                <Download className="h-4 w-4" />
                Generate
              </Button>
            )}
          />
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={generatePdf}>
              <FileText className="mr-2 h-4 w-4" />
              5-page PDF report
            </DropdownMenuItem>
            <DropdownMenuItem onClick={generatePptx}>
              <Presentation className="mr-2 h-4 w-4" />
              PowerPoint deck
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() =>
                window.open(
                  `/report?ticker=${ticker}${accession ? `&accession=${accession}` : ""}`,
                  "_blank",
                )
              }
            >
              <FileText className="mr-2 h-4 w-4" />
              Preview report HTML
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
