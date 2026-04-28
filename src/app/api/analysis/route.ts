import { NextRequest } from "next/server";
import { runFullIngest } from "@/lib/ingest";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const ticker = url.searchParams.get("ticker");
  const accession = url.searchParams.get("accession") ?? undefined;
  if (!ticker) return new Response("Missing ticker", { status: 400 });
  try {
    const analysis = await runFullIngest(ticker, accession);
    return Response.json(analysis);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(message, { status: 500 });
  }
}
