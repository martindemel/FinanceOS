"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Unit } from "@/lib/format";

type AiOutput = {
  ticker: string;
  accession: string;
  step: string;
  text: string;
  citations: { title: string; url: string; accessed_at: string }[];
  usage?: {
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_creation_tokens: number;
    cost_estimate_usd: number;
    duration_ms: number;
  };
  toolsUsed?: boolean;
  completedAt?: string;
};

type UiState = {
  unit: Unit;
  setUnit: (u: Unit) => void;
  peerTicker: string | null;
  setPeerTicker: (t: string | null) => void;
  ai: Record<string, AiOutput>; // key = `${ticker}-${accession}-${step}`
  saveAi: (key: string, value: AiOutput) => void;
  clearAiFor: (ticker: string) => void;
  resetAi: (key: string) => void;
  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (v: boolean) => void;
  logOpen: boolean;
  setLogOpen: (v: boolean) => void;
  // Live streaming tracker (non-persistent so we don't cache partial streams on reload)
  streaming: Record<string, { text: string; citations: { title: string; url: string; accessed_at: string }[]; toolStatus?: string }>;
  setStreaming: (key: string, patch: Partial<UiState["streaming"][string]>) => void;
  clearStreaming: (key: string) => void;
  dcfOverrides: { wacc: number; growth: number; terminal: number } | null;
  setDcfOverrides: (v: UiState["dcfOverrides"]) => void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      unit: "billions",
      setUnit: (u) => set({ unit: u }),
      peerTicker: null,
      setPeerTicker: (t) => set({ peerTicker: t }),
      ai: {},
      saveAi: (key, value) =>
        set((s) => ({ ai: { ...s.ai, [key]: value } })),
      clearAiFor: (ticker) =>
        set((s) => {
          const next: Record<string, AiOutput> = {};
          for (const [k, v] of Object.entries(s.ai)) {
            if (v.ticker !== ticker) next[k] = v;
          }
          return { ai: next };
        }),
      resetAi: (key) =>
        set((s) => {
          const nextAi = { ...s.ai };
          delete nextAi[key];
          const nextStreaming = { ...s.streaming };
          delete nextStreaming[key];
          return { ai: nextAi, streaming: nextStreaming };
        }),
      commandOpen: false,
      setCommandOpen: (v) => set({ commandOpen: v }),
      shortcutsOpen: false,
      setShortcutsOpen: (v) => set({ shortcutsOpen: v }),
      logOpen: false,
      setLogOpen: (v) => set({ logOpen: v }),
      streaming: {},
      setStreaming: (key, patch) =>
        set((s) => {
          const existing = s.streaming[key] ?? { text: "", citations: [] };
          return {
            streaming: {
              ...s.streaming,
              [key]: { ...existing, ...patch },
            },
          };
        }),
      clearStreaming: (key) =>
        set((s) => {
          const next = { ...s.streaming };
          delete next[key];
          return { streaming: next };
        }),
      dcfOverrides: null,
      setDcfOverrides: (v) => set({ dcfOverrides: v }),
    }),
    {
      name: "ais-ui",
      partialize: (s) => ({
        unit: s.unit,
        peerTicker: s.peerTicker,
        ai: s.ai,
      }),
    },
  ),
);
