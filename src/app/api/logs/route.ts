import { NextRequest } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

async function readJsonl(file: string): Promise<Record<string, unknown>[]> {
  try {
    const raw = await fs.readFile(file, "utf-8");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l) as Record<string, unknown>;
        } catch {
          return null;
        }
      })
      .filter((v): v is Record<string, unknown> => v !== null);
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const ticker = url.searchParams.get("ticker")?.toUpperCase();
  const dir = path.join(process.cwd(), "cache");
  const [llm, sec, market] = await Promise.all([
    ticker ? readJsonl(path.join(dir, `${ticker}-llm.jsonl`)) : [],
    readJsonl(path.join(dir, "sec.jsonl")),
    readJsonl(path.join(dir, "market.jsonl")),
  ]);
  return Response.json({ llm, sec, market });
}
