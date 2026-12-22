/**
 * scripts/lib/imports.mjs
 * Who imports what, read from the source text: the import graph between
 * project files, and which npm packages the files still use.
 */
import path from "node:path";
import { CODE_EXT } from "./tree.mjs";

const IMPORT_RE =
  /(?:import|export)\s[^"'`;]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g;

/** Project source files. The scripts are tooling, and their text mentions imports as data. */
const isCode = (p, content) =>
  typeof content === "string" &&
  CODE_EXT.includes(path.extname(p)) &&
  !p.startsWith("scripts/");

/** The module specifiers a file imports. */
export function specifiersOf(content) {
  return [...content.matchAll(IMPORT_RE)]
    .map((m) => m[1] ?? m[2] ?? m[3] ?? m[4])
    .filter(Boolean);
}

export function resolveImport(spec, importer, state) {
  let base;
  if (spec.startsWith("@/")) base = spec.slice(2);
  else if (spec.startsWith("."))
    base = path.posix.normalize(
      path.posix.join(path.posix.dirname(importer), spec),
    );
  else return null;
  const candidates = [
    base,
    ...CODE_EXT.map((e) => base + e),
    ...CODE_EXT.map((e) => `${base}/index${e}`),
  ];
  return candidates.find((c) => state.has(c)) ?? null;
}

/** Which files the app can reach from its routes, and who imports each file. */
export function reachability(state) {
  const edges = new Map();
  const importers = new Map();
  for (const [p, content] of state) {
    if (!isCode(p, content)) continue;
    const deps = new Set();
    for (const spec of specifiersOf(content)) {
      const target = resolveImport(spec, p, state);
      if (target) {
        deps.add(target);
        if (!importers.has(target)) importers.set(target, new Set());
        importers.get(target).add(p);
      }
    }
    edges.set(p, deps);
  }
  const reachable = new Set();
  const stack = [...edges.keys()].filter((p) => p.startsWith("app/"));
  while (stack.length) {
    const p = stack.pop();
    if (reachable.has(p)) continue;
    reachable.add(p);
    for (const d of edges.get(p) ?? []) stack.push(d);
  }
  return { reachable, importers };
}

/** "@scope/name/sub" is the package "@scope/name"; "name/sub" is "name". */
export function packageOf(spec) {
  if (spec.startsWith(".") || spec.startsWith("@/") || spec.startsWith("node:"))
    return null;
  const parts = spec.split("/");
  return spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

/** Map of package name to the set of files that import it. */
export function importedPackages(state) {
  const used = new Map();
  for (const [p, content] of state) {
    if (!isCode(p, content)) continue;
    for (const spec of specifiersOf(content)) {
      const name = packageOf(spec);
      if (!name) continue;
      if (!used.has(name)) used.set(name, new Set());
      used.get(name).add(p);
    }
  }
  return used;
}
