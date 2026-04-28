#!/usr/bin/env node
import { existsSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const example = resolve(root, ".env.example");
const target = resolve(root, ".env.local");

if (existsSync(target)) {
  process.exit(0);
}
if (!existsSync(example)) {
  console.log("[setup-env] No .env.example found — skipping.");
  process.exit(0);
}
copyFileSync(example, target);
console.log("\n✓ Created .env.local from .env.example.");
console.log("  Fill ANTHROPIC_API_KEY via the /setup wizard, or edit .env.local directly.\n");
