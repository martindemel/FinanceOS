import { NextRequest } from "next/server";
import { getSubmissions, resolveTicker } from "@/lib/sec";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const ticker = url.searchParams.get("ticker");
  if (!ticker) return new Response("Missing ticker", { status: 400 });
  const entry = await resolveTicker(ticker);
  if (!entry) return new Response("Unknown ticker", { status: 404 });
  const subs = await getSubmissions(entry.cik);
  return Response.json({ ...entry, filings: subs.tenK.slice(0, 10) });
}
