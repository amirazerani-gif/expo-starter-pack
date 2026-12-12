/**
 * scripts/commands/check/report.mjs
 * The report printed at the end of a run, and the JSON report.
 *
 * The JSON report (version 1) has this shape:
 *   { version, generatedAt, ok, durationMs, strict, node, git: { commit, branch },
 *     checks: [{ id, name, command, blocking, status, exitCode, durationMs, summary,
 *                counts: { errors, warnings },
 *                issues: [{ file, line, column, severity, code, message, details? }],
 *                notes: [string], output? }] }
 * status is "passed", "failed", "error" (could not run) or "skipped".
 * A check that was turned off also has off: true.
 */
import fs from "node:fs";
import path from "node:path";
import { toPosix } from "../../lib/paths.mjs";
import { git } from "../../lib/shell.mjs";
import { clip, firstLine, seconds } from "../../lib/text.mjs";
import { dim, green, red, say } from "../../lib/ui.mjs";
import {
  RULE_WIDTH,
  labelOf,
  reportedOnly,
  sectionRule,
  toneOf,
} from "./labels.mjs";

const REPORT_VERSION = 1;
/** Issues listed per check in the log. The JSON report always has all of them. */
const SHOWN_ISSUES = 10;
/** Detail lines printed under an issue (expo-doctor). The JSON has them all. */
export const MAX_DETAIL_LINES = 40;

/** Errors first, so a warning never hides the error that fails the run. */
export const errorsFirst = (issues) =>
  [...issues].sort(
    (a, b) => Number(b.severity === "error") - Number(a.severity === "error"),
  );

function top(issues, key, n) {
  const counts = new Map();
  for (const i of issues) {
    const k = i[key];
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, n);
}

const category = (r) =>
  r.off ? "off" : reportedOnly(r) ? "reported" : r.status;
const WORDS = {
  passed: "passed",
  failed: "failed",
  error: "could not run",
  reported: "reported, not blocking",
  skipped: "skipped",
  off: "turned off",
};

export function printReport(results, { ok, durationMs }) {
  say();
  const nameWidth = Math.max(...results.map((r) => r.name.length));
  for (const r of results) {
    say(
      `[${labelOf(r)}] ${r.name.padEnd(nameWidth)}  ${r.summary}${
        r.status === "skipped" ? "" : dim(`  (${seconds(r.durationMs)})`)
      }${reportedOnly(r) ? dim("  not blocking") : ""}`,
    );
  }

  for (const r of results) {
    const problems = r.status === "failed" || r.status === "error";
    if (!problems && r.counts.warnings === 0) continue;
    if (r.status === "skipped") continue;
    if (!r.notes.length && !r.output && !r.issues.length) continue;
    say();
    say(sectionRule(`${r.name}`, toneOf(r)));
    say();
    for (const n of r.notes) say(`  ${n}`);
    if (r.output)
      say(
        r.output
          .split("\n")
          .map((l) => `  | ${l}`)
          .join("\n"),
      );
    if (r.issues.length === 0) continue;
    const fileList = top(r.issues, "file", 5);
    if (fileList.length > 1) {
      say("  By file:");
      for (const [f, n] of fileList) say(`    ${String(n).padStart(3)}  ${f}`);
    }
    const codeList = top(r.issues, "code", 5);
    if (codeList.length > 1) {
      say(`  By ${r.id === "tsc" ? "code" : "rule"}:`);
      for (const [c, n] of codeList) say(`    ${String(n).padStart(3)}  ${c}`);
    }
    const shown = errorsFirst(r.issues).slice(0, SHOWN_ISSUES);
    say(
      `  ${r.issues.length > shown.length ? `First ${shown.length} of ${r.issues.length}` : "Issues"}:`,
    );
    for (const [n, i] of shown.entries()) {
      const where = i.file ? `${i.file}${i.line ? `:${i.line}` : ""}` : "";
      const details = i.details ?? [];
      // Issues that carry an explanation (expo-doctor) get a blank line between them.
      if (details.length && n > 0) say();
      const text = details.length
        ? firstLine(i.message)
        : clip(firstLine(i.message));
      say(`    ${where}${where ? " " : ""}${i.severity} ${i.code}  ${text}`);
      for (const d of details.slice(0, MAX_DETAIL_LINES)) say(`        ${d}`);
      if (details.length > MAX_DETAIL_LINES)
        say(
          `        ...${details.length - MAX_DETAIL_LINES} more lines in the JSON report`,
        );
    }
  }

  const tally = results.reduce(
    (t, r) => ({ ...t, [category(r)]: (t[category(r)] ?? 0) + 1 }),
    {},
  );
  const tallyText = Object.keys(WORDS)
    .filter((s) => tally[s])
    .map((s) => `${tally[s]} ${WORDS[s]}`)
    .join(", ");
  say();
  say(dim("─".repeat(RULE_WIDTH)));
  say();
  say(
    `Result: ${ok ? green("PASSED") : red("FAILED")} (${tallyText}) in ${seconds(durationMs)}`,
  );
}

export function writeJsonReport(
  jsonPath,
  { results, ok, durationMs, startedAt, strict },
) {
  const report = {
    version: REPORT_VERSION,
    generatedAt: new Date(startedAt).toISOString(),
    ok,
    durationMs,
    strict,
    node: process.version,
    git: {
      commit: git("rev-parse --short HEAD"),
      branch: git("rev-parse --abbrev-ref HEAD"),
    },
    checks: results,
  };
  try {
    fs.mkdirSync(path.dirname(path.resolve(jsonPath)), { recursive: true });
    fs.writeFileSync(
      path.resolve(jsonPath),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    say(`Report written to ${toPosix(jsonPath)}`);
  } catch (e) {
    say(`Could not write the report: ${e.message}`);
  }
}
