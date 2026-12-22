/**
 * scripts/lib/tree.mjs
 * Reading the project's files into memory, so a command can plan its changes
 * before it writes anything.
 */
import fs from "node:fs";
import path from "node:path";
import { abs } from "./paths.mjs";

export const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".expo",
  ".upgrade",
  "android",
  "ios",
  "dist",
  "web-build",
]);
export const CODE_EXT = [".ts", ".tsx", ".js", ".jsx", ".mjs"];
export const TEXT_EXT = new Set([
  ...CODE_EXT,
  ".json",
  ".md",
  ".yaml",
  ".yml",
  ".example",
]);

/** Every project file path, relative and with "/" separators. */
export function walk(dir, out = []) {
  for (const entry of fs.readdirSync(abs(dir), { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const p = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Map of path to text content (null for files that are not text). */
export function listTree() {
  const files = new Map();
  for (const p of walk("")) {
    const ext = path.extname(p);
    files.set(p, TEXT_EXT.has(ext) ? fs.readFileSync(abs(p), "utf8") : null);
  }
  return files;
}
