import { deleteCache } from "@/lib/cache";

export const runtime = "nodejs";

export async function POST() {
  await deleteCache();
  return Response.json({ ok: true });
}
