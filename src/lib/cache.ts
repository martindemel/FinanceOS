import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, "cache");

export async function ensureCacheDir(): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
}

export function cachePath(...parts: string[]): string {
  return path.join(CACHE_DIR, ...parts);
}

export async function readJson<T>(file: string, maxAgeMs?: number): Promise<T | null> {
  try {
    const full = path.join(CACHE_DIR, file);
    const stat = await fs.stat(full);
    if (maxAgeMs !== undefined && Date.now() - stat.mtimeMs > maxAgeMs) return null;
    const raw = await fs.readFile(full, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeJson(file: string, data: unknown): Promise<void> {
  await ensureCacheDir();
  const full = path.join(CACHE_DIR, file);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, JSON.stringify(data, null, 2), "utf-8");
}

export async function readText(file: string, maxAgeMs?: number): Promise<string | null> {
  try {
    const full = path.join(CACHE_DIR, file);
    const stat = await fs.stat(full);
    if (maxAgeMs !== undefined && Date.now() - stat.mtimeMs > maxAgeMs) return null;
    return await fs.readFile(full, "utf-8");
  } catch {
    return null;
  }
}

export async function writeText(file: string, text: string): Promise<void> {
  await ensureCacheDir();
  const full = path.join(CACHE_DIR, file);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, text, "utf-8");
}

export async function appendJsonl(file: string, record: Record<string, unknown>): Promise<void> {
  await ensureCacheDir();
  const full = path.join(CACHE_DIR, file);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.appendFile(full, JSON.stringify(record) + "\n", "utf-8");
}

export async function deleteCache(): Promise<void> {
  try {
    await fs.rm(CACHE_DIR, { recursive: true, force: true });
  } catch {
    // ignore
  }
  await ensureCacheDir();
}

export async function listCache(): Promise<string[]> {
  try {
    await ensureCacheDir();
    const entries = await fs.readdir(CACHE_DIR);
    return entries;
  } catch {
    return [];
  }
}
