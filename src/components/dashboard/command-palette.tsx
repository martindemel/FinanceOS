"use client";
import { useEffect } from "react";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "@/components/ui/command";
import { useUiStore } from "@/stores/ui-store";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Search,
  PlayCircle,
  FileText,
  Presentation,
  Moon,
  Users,
  ListEnd,
  Keyboard,
  Settings,
  Trash2,
  Link as LinkIcon,
} from "lucide-react";

export function CommandPalette({ ticker }: { ticker: string }) {
  const { commandOpen, setCommandOpen, setShortcutsOpen, setLogOpen, clearAiFor } = useUiStore();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, setCommandOpen]);

  const switchTicker = (t: string) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("ticker", t);
    params.delete("accession");
    router.push(`${pathname}?${params.toString()}`);
    setCommandOpen(false);
  };

  const openSetup = () => {
    router.push("/setup");
    setCommandOpen(false);
  };

  const runAll = async () => {
    setCommandOpen(false);
    toast.info("Starting run-all…", { description: "Use the AI panel to monitor progress." });
    // The AI tabs component owns actual streaming; surface a signal by dispatching a CustomEvent.
    window.dispatchEvent(new CustomEvent("ais:run-all"));
  };
  const runThesis = async () => {
    setCommandOpen(false);
    window.dispatchEvent(new CustomEvent("ais:run-thesis"));
  };

  const copyUrl = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast.success("URL copied");
    setCommandOpen(false);
  };

  const resetCache = async () => {
    clearAiFor(ticker);
    try {
      await fetch("/api/cache/reset", { method: "POST" });
      toast.success("Cache cleared");
    } catch {
      toast.error("Failed to clear cache");
    }
    setCommandOpen(false);
  };

  return (
    <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
      <CommandInput placeholder="Type a command or search…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Ticker">
          {["GOOG", "MSFT", "AAPL", "NVDA", "META", "AMZN", "TSLA"].map((t) => (
            <CommandItem key={t} onSelect={() => switchTicker(t)}>
              <Search className="mr-2 h-4 w-4" />
              Switch to {t}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Analysis">
          <CommandItem onSelect={runAll}>
            <PlayCircle className="mr-2 h-4 w-4" />
            Run all 6 analyses
          </CommandItem>
          <CommandItem onSelect={runThesis}>
            <PlayCircle className="mr-2 h-4 w-4" />
            Run investment thesis
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Reports">
          <CommandItem
            onSelect={() => {
              window.location.href = `/api/report/pdf?ticker=${ticker}`;
              setCommandOpen(false);
            }}
          >
            <FileText className="mr-2 h-4 w-4" />
            Generate PDF
          </CommandItem>
          <CommandItem
            onSelect={() => {
              window.location.href = `/api/report/pptx?ticker=${ticker}`;
              setCommandOpen(false);
            }}
          >
            <Presentation className="mr-2 h-4 w-4" />
            Generate PowerPoint
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="View">
          <CommandItem onSelect={() => { setTheme(theme === "dark" ? "light" : "dark"); setCommandOpen(false); }}>
            <Moon className="mr-2 h-4 w-4" />
            Toggle theme
          </CommandItem>
          <CommandItem onSelect={() => { setLogOpen(true); setCommandOpen(false); }}>
            <ListEnd className="mr-2 h-4 w-4" />
            Show request log
          </CommandItem>
          <CommandItem onSelect={() => { setShortcutsOpen(true); setCommandOpen(false); }}>
            <Keyboard className="mr-2 h-4 w-4" />
            Keyboard shortcuts
          </CommandItem>
          <CommandItem onSelect={() => { window.dispatchEvent(new CustomEvent("ais:toggle-peer")); setCommandOpen(false); }}>
            <Users className="mr-2 h-4 w-4" />
            Toggle peer compare
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Config">
          <CommandItem onSelect={openSetup}>
            <Settings className="mr-2 h-4 w-4" />
            Update API keys (/setup)
          </CommandItem>
          <CommandItem onSelect={copyUrl}>
            <LinkIcon className="mr-2 h-4 w-4" />
            Copy dashboard URL
          </CommandItem>
          <CommandItem onSelect={resetCache}>
            <Trash2 className="mr-2 h-4 w-4" />
            Reset cache
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
