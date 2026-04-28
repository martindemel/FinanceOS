"use client";

import { useState, useTransition } from "react";
import { saveEnv } from "@/app/actions/env";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ExternalLink, KeyRound, Globe, Newspaper, Mail } from "lucide-react";

type Props = {
  status: {
    hasAnthropic: boolean;
    hasSecUa: boolean;
    hasFinnhub: boolean;
    hasTavily: boolean;
    defaultTicker: string;
    secUserAgent: string;
  };
};

export function SetupForm({ status }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [anthropicKey, setAnthropicKey] = useState("");
  const [secUserAgent, setSecUserAgent] = useState(status.secUserAgent);
  const [finnhubKey, setFinnhubKey] = useState("");
  const [tavilyKey, setTavilyKey] = useState("");
  const [defaultTicker, setDefaultTicker] = useState(status.defaultTicker);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveEnv({
        anthropicKey: anthropicKey || undefined,
        secUserAgent: secUserAgent || undefined,
        finnhubKey: finnhubKey || undefined,
        tavilyKey: tavilyKey || undefined,
        defaultTicker: defaultTicker || undefined,
      });
      if (result.ok) {
        toast.success("Settings saved to .env.local", {
          description: "Dev server reloads env automatically. You can now run analyses.",
        });
        router.push("/");
        router.refresh();
      } else {
        toast.error("Failed to save settings", { description: result.error });
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" />
            Anthropic API key
            {status.hasAnthropic ? (
              <Badge variant="default" className="ml-auto">set</Badge>
            ) : (
              <Badge variant="destructive" className="ml-auto">required</Badge>
            )}
          </CardTitle>
          <CardDescription>
            Used for every AI narrative. Get a key at{" "}
            <a
              href="https://console.anthropic.com/settings/keys"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--brand-600)] underline"
            >
              console.anthropic.com <ExternalLink className="h-3 w-3" />
            </a>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor="anthropic">ANTHROPIC_API_KEY</Label>
          <Input
            id="anthropic"
            type="password"
            autoComplete="off"
            placeholder={status.hasAnthropic ? "•••••••• (already set — leave blank to keep)" : "sk-ant-..."}
            value={anthropicKey}
            onChange={(e) => setAnthropicKey(e.target.value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            SEC EDGAR contact
            <Badge variant={status.hasSecUa ? "default" : "secondary"} className="ml-auto">
              {status.hasSecUa ? "set" : "required"}
            </Badge>
          </CardTitle>
          <CardDescription>
            SEC requires a descriptive User-Agent including a contact email. Without it, SEC responds with HTTP 403.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor="sec">SEC_USER_AGENT</Label>
          <Input
            id="sec"
            type="text"
            value={secUserAgent}
            onChange={(e) => setSecUserAgent(e.target.value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            Finnhub API key
            <Badge variant={status.hasFinnhub ? "default" : "outline"} className="ml-auto">
              {status.hasFinnhub ? "set" : "optional"}
            </Badge>
          </CardTitle>
          <CardDescription>
            Free at <a href="https://finnhub.io/register" target="_blank" rel="noreferrer" className="text-[var(--brand-600)] underline">finnhub.io</a>. Enables live price, market cap, beta, and a 30-day ticker news feed. Without a key, market data runs in degraded mode.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor="finnhub">FINNHUB_API_KEY</Label>
          <Input
            id="finnhub"
            type="password"
            autoComplete="off"
            placeholder={status.hasFinnhub ? "•••••••• (already set — leave blank to keep)" : "c..."}
            value={finnhubKey}
            onChange={(e) => setFinnhubKey(e.target.value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Newspaper className="h-4 w-4" />
            Tavily API key
            <Badge variant={status.hasTavily ? "default" : "outline"} className="ml-auto">
              {status.hasTavily ? "set" : "optional"}
            </Badge>
          </CardTitle>
          <CardDescription>
            Free at <a href="https://tavily.com" target="_blank" rel="noreferrer" className="text-[var(--brand-600)] underline">tavily.com</a>. Powers the &ldquo;Find related coverage&rdquo; button. Anthropic&apos;s built-in web_search is used for the Risks and Thesis prompts regardless.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor="tavily">TAVILY_API_KEY</Label>
          <Input
            id="tavily"
            type="password"
            autoComplete="off"
            placeholder={status.hasTavily ? "•••••••• (already set — leave blank to keep)" : "tvly-..."}
            value={tavilyKey}
            onChange={(e) => setTavilyKey(e.target.value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Default ticker</CardTitle>
          <CardDescription>Dashboard opens on this ticker. Switchable at runtime via the header search or the ⌘K palette.</CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor="ticker">DEFAULT_TICKER</Label>
          <Input
            id="ticker"
            type="text"
            value={defaultTicker}
            onChange={(e) => setDefaultTicker(e.target.value.toUpperCase())}
          />
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" disabled={pending} size="lg">
          {pending ? "Saving..." : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
