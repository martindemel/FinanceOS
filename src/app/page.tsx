import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PROMPTS } from "@/prompts";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ ticker?: string; accession?: string }>;
}) {
  const sp = await searchParams;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    redirect("/setup");
  }
  const ticker = (sp.ticker ?? process.env.DEFAULT_TICKER ?? "GOOG").toUpperCase();
  // Serialize prompts for client (only label, file, body, tools, maxTokens — no module references)
  const promptsForClient: Record<
    string,
    { label: string; file: string; body: string; tools: boolean; maxTokens: number }
  > = {};
  for (const [key, value] of Object.entries(PROMPTS)) {
    promptsForClient[key] = {
      label: value.label,
      file: value.file,
      body: value.body,
      tools: value.tools,
      maxTokens: value.maxTokens,
    };
  }
  return <DashboardShell ticker={ticker} accession={sp.accession} prompts={promptsForClient} />;
}
