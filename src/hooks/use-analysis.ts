"use client";
import { useQuery } from "@tanstack/react-query";
import type { Analysis } from "@/lib/analysis";

export function useAnalysis(ticker: string, accession?: string | null) {
  return useQuery({
    queryKey: ["analysis", ticker, accession ?? "latest"],
    enabled: Boolean(ticker),
    queryFn: async (): Promise<Analysis> => {
      const params = new URLSearchParams({ ticker });
      if (accession) params.set("accession", accession);
      const res = await fetch(`/api/analysis?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        const message = await res.text();
        throw new Error(message || `Failed to load analysis (${res.status})`);
      }
      return res.json() as Promise<Analysis>;
    },
    staleTime: 30 * 60 * 1000,
  });
}
