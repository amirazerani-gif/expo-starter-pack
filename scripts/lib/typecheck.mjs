/**
 * scripts/lib/typecheck.mjs
 * Running tsc and summarising what it found, for the commands that change
 * the project and want to prove it still compiles.
 */
import { execSync } from "node:child_process";
import { toPosix } from "./paths.mjs";
import { say } from "./ui.mjs";

export function runTsc() {
  try {
    execSync("npx tsc --noEmit", {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { ok: true, errors: [], raw: "" };
  } catch (e) {
    const raw = `${e.stdout ?? ""}${e.stderr ?? ""}`;
    const errors = [
      ...raw.matchAll(/^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/gm),
    ].map((m) => ({
      file: toPosix(m[1]),
      line: Number(m[2]),
      code: m[4],
      message: m[5],
    }));
    return { ok: false, errors, raw };
  }
}

const HINTS = {
  TS2307:
    "Cannot find module: an import still points at a file that was removed.",
  TS2305: "A file no longer exports a name that something imports.",
  TS2322:
    "If it mentions Href or a route path, the typed routes are stale: run npx expo start -c.",
  TS2345:
    "If it mentions Href or a route path, the typed routes are stale: run npx expo start -c.",
};

export function tscInsight(result, label) {
  if (result.ok) {
    say(`tsc ${label}: clean, 0 errors.`);
    return;
  }
  say(`tsc ${label}: ${result.errors.length} error(s).`);
  if (result.errors.length === 0) {
    say(result.raw.split("\n").slice(0, 15).join("\n"));
    return;
  }
  const byFile = new Map();
  const byCode = new Map();
  for (const e of result.errors) {
    byFile.set(e.file, (byFile.get(e.file) ?? 0) + 1);
    byCode.set(e.code, (byCode.get(e.code) ?? 0) + 1);
  }
  say("  By file:");
  for (const [f, n] of [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 10))
    say(`    ${n}  ${f}`);
  say("  By code:");
  for (const [c, n] of [...byCode].sort((a, b) => b[1] - a[1]))
    say(`    ${n}  ${c}${HINTS[c] ? `: ${HINTS[c]}` : ""}`);
  say("  First errors:");
  for (const e of result.errors.slice(0, 8))
    say(`    ${e.file}:${e.line} ${e.code} ${e.message}`);
}
