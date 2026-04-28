"use client";
import { CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { TickerEntry } from "@/lib/sec";

export function TickerSearch({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSelect: (ticker: string) => void;
}) {
  const [q, setQ] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["ticker-search", q],
    enabled: open,
    queryFn: async (): Promise<TickerEntry[]> => {
      const res = await fetch(`/api/ticker-search?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      if (!res.ok) return [];
      return res.json();
    },
  });
  useEffect(() => {
    if (!open) setQ("");
  }, [open]);
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search ticker or company name..." value={q} onValueChange={setQ} />
      <CommandList>
        <CommandEmpty>{isLoading ? "Searching..." : "No matches."}</CommandEmpty>
        <CommandGroup heading="Companies">
          {(data ?? []).map((t) => (
            <CommandItem
              key={t.cik}
              value={`${t.ticker} ${t.name}`}
              onSelect={() => {
                onSelect(t.ticker);
                onOpenChange(false);
              }}
            >
              <span className="font-mono text-xs font-semibold text-[var(--brand-600)] w-16">{t.ticker}</span>
              <span className="flex-1 truncate">{t.name}</span>
              <span className="tabular font-mono text-[10px] text-muted-foreground">CIK {t.cik.replace(/^0+/, "")}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
