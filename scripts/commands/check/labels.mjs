/**
 * scripts/commands/check/labels.mjs
 * How a result is labelled and coloured in the log.
 */
import { dim, green, red, yellow } from "../../lib/ui.mjs";

/** A failed or unrunnable check that does not block the run (lint). */
export const reportedOnly = (r) =>
  !r.blocking && ["failed", "error"].includes(r.status);

export const labelOf = (r) => {
  if (r.off) return yellow("OFF ");
  if (reportedOnly(r)) return yellow("WARN");
  return {
    passed: green("PASS"),
    failed: red("FAIL"),
    error: yellow("ERR "),
    skipped: dim("SKIP"),
  }[r.status];
};

/** The colour that goes with a result: green, red or yellow. */
export const toneOf = (r) =>
  r.off || reportedOnly(r) || r.status === "error"
    ? yellow
    : r.status === "failed"
      ? red
      : green;

export const RULE_WIDTH = Math.min(process.stdout.columns || 80, 80);

/** A header line that starts a report section: "── Title ───────────". */
export const sectionRule = (title, tone) => {
  const head = `── ${title} `;
  return tone(head + "─".repeat(Math.max(3, RULE_WIDTH - head.length)));
};
