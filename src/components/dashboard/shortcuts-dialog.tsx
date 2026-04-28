"use client";
import { useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useUiStore } from "@/stores/ui-store";

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: "⌘ K", label: "Open command palette" },
  { keys: "T", label: "Toggle theme" },
  { keys: "G R", label: "Generate PDF report" },
  { keys: "G P", label: "Generate PowerPoint" },
  { keys: "1–6", label: "Jump between AI narrative tabs" },
  { keys: "U", label: "Cycle unit toggle" },
  { keys: "P", label: "Toggle peer compare" },
  { keys: "L", label: "Open request log" },
  { keys: "?", label: "Show this panel" },
  { keys: "Esc", label: "Close overlays" },
];

export function ShortcutsDialog() {
  const { shortcutsOpen, setShortcutsOpen, setCommandOpen, setLogOpen, unit, setUnit } = useUiStore();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "l" || e.key === "L") {
        if (e.metaKey || e.ctrlKey) return;
        setLogOpen(true);
      } else if (e.key === "u" || e.key === "U") {
        const order = ["billions", "millions", "usd"] as const;
        const next = order[(order.indexOf(unit) + 1) % order.length];
        setUnit(next);
      } else if (e.key === "Escape") {
        setShortcutsOpen(false);
        setCommandOpen(false);
        setLogOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setShortcutsOpen, setCommandOpen, setLogOpen, unit, setUnit]);

  return (
    <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Press ? anywhere to open this panel.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2">
              <span className="text-sm">{s.label}</span>
              <kbd className="rounded border border-border bg-background px-2 py-0.5 font-mono text-xs">{s.keys}</kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
