"use client";

import { useQuery } from "@tanstack/react-query";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useUiStore } from "@/stores/ui-store";
import { Download } from "lucide-react";

type LogRecord = Record<string, unknown>;

export function RequestLog({ ticker }: { ticker: string }) {
  const { logOpen, setLogOpen } = useUiStore();
  const { data, refetch, isFetching } = useQuery({
    queryKey: ["request-log", ticker, logOpen],
    enabled: logOpen,
    queryFn: async () => {
      const res = await fetch(`/api/logs?ticker=${ticker}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json() as Promise<{ llm: LogRecord[]; sec: LogRecord[]; market: LogRecord[] }>;
    },
  });
  const doExport = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${ticker}-request-log.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Drawer open={logOpen} onOpenChange={setLogOpen}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Request log</DrawerTitle>
          <DrawerDescription>
            Every Anthropic, SEC, and market-data request made on this machine — with tokens and cost for Anthropic.
          </DrawerDescription>
          <div className="mt-2 flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
              Refresh
            </Button>
            <Button size="sm" variant="outline" onClick={doExport}>
              <Download className="mr-1 h-4 w-4" />
              Export JSON
            </Button>
          </div>
        </DrawerHeader>
        <div className="p-4">
          <Tabs defaultValue="llm">
            <TabsList>
              <TabsTrigger value="llm">Anthropic</TabsTrigger>
              <TabsTrigger value="sec">SEC</TabsTrigger>
              <TabsTrigger value="market">Market/News</TabsTrigger>
            </TabsList>
            <TabsContent value="llm">
              <LogTable rows={data?.llm ?? []} columns={["ts", "step", "input_tokens", "output_tokens", "cache_read_tokens", "cost_estimate_usd", "duration_ms"]} />
            </TabsContent>
            <TabsContent value="sec">
              <LogTable rows={data?.sec ?? []} columns={["ts", "url", "status", "duration_ms"]} />
            </TabsContent>
            <TabsContent value="market">
              <LogTable rows={data?.market ?? []} columns={["ts", "url", "status", "duration_ms"]} />
            </TabsContent>
          </Tabs>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function LogTable({ rows, columns }: { rows: LogRecord[]; columns: string[] }) {
  if (rows.length === 0) {
    return <p className="mt-3 text-sm text-muted-foreground">No entries yet.</p>;
  }
  return (
    <div className="mt-3 max-h-[60vh] overflow-auto rounded-md border border-border">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-background">
          <tr>
            {columns.map((c) => (
              <th key={c} className="border-b border-border p-2 text-left font-medium text-muted-foreground">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(-200).reverse().map((r, i) => (
            <tr key={i} className="border-b border-border last:border-b-0">
              {columns.map((c) => (
                <td key={c} className="tabular p-2 font-mono">
                  {typeof r[c] === "number"
                    ? c === "cost_estimate_usd"
                      ? `$${(r[c] as number).toFixed(4)}`
                      : (r[c] as number).toLocaleString()
                    : String(r[c] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
