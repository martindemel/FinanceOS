"use client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useUiStore } from "@/stores/ui-store";
import { getPeers } from "@/lib/finance/peers";
import { Users, X } from "lucide-react";

export function PeerToggle({ ticker }: { ticker: string }) {
  const { peerTicker, setPeerTicker } = useUiStore();
  const peers = getPeers(ticker);
  return (
    <Popover>
      <PopoverTrigger
        render={(props) => (
          <Button
            {...props}
            variant={peerTicker ? "default" : "outline"}
            size="sm"
            className="hidden gap-2 md:inline-flex"
          >
            <Users className="h-4 w-4" />
            {peerTicker ? `vs ${peerTicker}` : "Peer"}
          </Button>
        )}
      />
      <PopoverContent align="end" className="w-56">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Compare {ticker} vs…</p>
        {peerTicker ? (
          <div className="mb-2 flex items-center justify-between rounded-md border border-border bg-muted p-2">
            <span className="font-mono text-xs">{peerTicker}</span>
            <Button variant="ghost" size="icon-xs" onClick={() => setPeerTicker(null)}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-1.5">
          {peers.map((p) => (
            <Button key={p} variant="outline" size="sm" onClick={() => setPeerTicker(p)}>
              {p}
            </Button>
          ))}
          {peers.length === 0 ? (
            <span className="text-xs text-muted-foreground">No curated peers for {ticker}.</span>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
