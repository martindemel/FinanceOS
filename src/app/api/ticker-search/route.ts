import { NextRequest } from "next/server";
import { searchTickers } from "@/lib/sec";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const results = await searchTickers(q, 15);
  return Response.json(results);
}
