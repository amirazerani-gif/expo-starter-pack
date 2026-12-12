/**
 * scripts/commands/check/progress.mjs
 * The progress bars drawn while the checks run.
 *
 * tsc, eslint and expo-doctor report no progress of their own, so the bars are
 * an estimate: time elapsed against how long the same check took on the
 * previous run (kept in node_modules/.cache), and never past 99% until the
 * check has really finished. Drawn only in an interactive terminal; CI logs
 * and pipes get plain output.
 */
import fs from "node:fs";
import path from "node:path";
import { abs } from "../../lib/paths.mjs";
import { seconds } from "../../lib/text.mjs";
import { green } from "../../lib/ui.mjs";
import { labelOf, toneOf } from "./labels.mjs";

const TIMINGS_FILE = "node_modules/.cache/check-timings.json";
const BAR_WIDTH = 10;

export const isInteractive = () =>
  !!process.stdout.isTTY && !process.env.CI && !process.env.GITHUB_ACTIONS;

function readTimings() {
  try {
    return JSON.parse(fs.readFileSync(abs(TIMINGS_FILE), "utf8"));
  } catch {
    return {};
  }
}

export function saveTimings(results) {
  const next = { ...readTimings() };
  for (const r of results)
    if (r.status === "passed" || r.status === "failed")
      next[r.id] = r.durationMs;
  try {
    fs.mkdirSync(path.dirname(abs(TIMINGS_FILE)), { recursive: true });
    fs.writeFileSync(abs(TIMINGS_FILE), JSON.stringify(next));
  } catch {
    /* timings are a nicety; never fail the run for them */
  }
}

/** Starts drawing a bar for each check in `checks`. */
export function startProgress(checks) {
  const ids = checks.map((c) => c.id);
  const expected = {
    ...Object.fromEntries(checks.map((c) => [c.id, c.expectedMs])),
    ...readTimings(),
  };
  const width = Math.max(...ids.map((id) => id.length));
  const state = new Map(
    ids.map((id) => [
      id,
      { start: Date.now(), end: null, tag: "", tone: green },
    ]),
  );
  let drawn = 0;

  const frame = () => [
    "Running checks in parallel (estimated progress):",
    ...ids.map((id) => {
      const st = state.get(id);
      const elapsed = (st.end ?? Date.now()) - st.start;
      const pct = st.end
        ? 100
        : Math.min(99, Math.floor((elapsed / (expected[id] || 15000)) * 100));
      const filled = Math.floor(pct / 10);
      const bar = st.tone("=".repeat(filled)) + " ".repeat(BAR_WIDTH - filled);
      return `  ${id.padEnd(width)} [${bar}] ${String(pct).padStart(3)}%  ${seconds(elapsed)}${st.tag ? `  ${st.tag}` : ""}`;
    }),
  ];
  const draw = () => {
    const lines = frame();
    if (drawn) process.stdout.write(`\x1b[${drawn}A`);
    process.stdout.write(`${lines.map((l) => `\x1b[2K${l}`).join("\n")}\n`);
    drawn = lines.length;
  };
  draw();
  const timer = setInterval(draw, 100);

  return {
    finish(id, result) {
      const st = state.get(id);
      st.end = Date.now();
      st.tag = `[${labelOf(result)}]`;
      st.tone = toneOf(result);
    },
    /** Stops the animation and wipes the bars, so the report prints clean. */
    stop() {
      clearInterval(timer);
      if (drawn) process.stdout.write(`\x1b[${drawn}A\x1b[J`);
    },
  };
}
