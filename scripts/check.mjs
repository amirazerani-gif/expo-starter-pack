#!/usr/bin/env node
/**
 * scripts/check.mjs
 * Runs the project's health checks together and prints one combined report:
 * type-check (tsc), lint (eslint) and expo-doctor. The same script runs on
 * your machine and in CI (.github/workflows/ci.yml).
 *
 *   npm run check                          run all three, print the report
 *   npm run check -- --json                also write check-report.json
 *   npm run check -- --json out/report.json   ...to a path of your choice
 *   npm run check -- --only tsc,lint       run only these checks
 *   npm run check -- --skip doctor         run everything except these
 *   npm run check -- --strict              lint becomes blocking too, and
 *                                          lint warnings count as failures
 *
 * Checks (ids for --only and --skip), all run from the installed packages:
 *   tsc      tsc --noEmit                   blocking
 *   env      check-env.mjs (EXPO_PUBLIC_*)  blocking
 *   doctor   expo-doctor (needs internet)   blocking
 *   lint     eslint .                       reported, NOT blocking
 *
 * Blocking means the run fails if that check fails. Lint problems are always
 * shown in the report, annotated in GitHub, and saved in the JSON file, but
 * they never change the exit code (unless you pass --strict), so the
 * pipeline carries on. Every check always runs: one failing never stops the
 * others, and the full report is printed at the end.
 *
 * The checks run in parallel. In an interactive terminal, a progress bar per
 * check is drawn while they run (an estimate: see "Progress display" below),
 * then the report is printed in one piece. In
 * GitHub Actions the script also adds an annotation per issue (up to 10 per
 * check: errors for blocking checks, warnings for lint) and writes a summary
 * to the run page.
 *
 * Exit codes (only blocking checks count):
 *   0   no blocking check failed
 *   1   a blocking check found problems
 *   2   a blocking check could not run (missing config, no network for
 *       expo-doctor), and no blocking check failed
 *
 * The JSON report (version 1) has this shape:
 *   { version, generatedAt, ok, durationMs, strict, node, git: { commit, branch },
 *     checks: [{ id, name, command, blocking, status, exitCode, durationMs, summary,
 *                counts: { errors, warnings },
 *                issues: [{ file, line, column, severity, code, message, details? }],
 *                notes: [string], output? }] }
 * status is "passed", "failed", "error" (could not run) or "skipped".
 */
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// ─── Configuration ──────────────────────────────────────────────
const REPORT_VERSION = 1;
const DEFAULT_JSON_PATH = "check-report.json";
/** Issues listed per check in the log. The JSON report always has all of them. */
const SHOWN_ISSUES = 10;
/** GitHub shows at most 10 annotations of each kind per step. */
const MAX_ANNOTATIONS = 10;
/** Detail lines printed under an issue (expo-doctor). The JSON has them all. */
const MAX_DETAIL_LINES = 40;
/** How long one check may run before it is stopped and reported as stuck. */
const CHECK_TIMEOUT_MS =
  (Number(process.env.CHECK_TIMEOUT_SECONDS) || 180) * 1000;
const TAIL_CHARS = 1500;
const ESLINT_CONFIGS = [
  "eslint.config.js",
  "eslint.config.mjs",
  "eslint.config.cjs",
  "eslint.config.ts",
];
const NETWORK_RE =
  /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|requires a connection/i;

// ─── Small helpers ──────────────────────────────────────────────
const toPosix = (p) => p.split(path.sep).join("/");
const abs = (p) => path.join(process.cwd(), ...p.split("/"));
const has = (p) => fs.existsSync(abs(p));
const say = (s = "") => console.log(s);
const fail = (s) => {
  console.error(`\n[check] ${s}\n`);
  process.exit(2);
};

const useColor =
  !process.env.NO_COLOR && (process.stdout.isTTY || !!process.env.FORCE_COLOR);
const paint = (code, s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = (s) => paint(32, s);
const red = (s) => paint(31, s);
const yellow = (s) => paint(33, s);
const dim = (s) => paint(2, s);

const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
const tail = (s) => {
  const t = stripAnsi(s).trim();
  return t.length > TAIL_CHARS ? `...${t.slice(-TAIL_CHARS)}` : t;
};
const firstLine = (s) => s.split("\n")[0].trim();
const clip = (s, n = 110) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;

function tryExec(cmd) {
  try {
    return execSync(cmd, {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

const active = new Set();

/** Stops a command and everything it started (a plain kill leaves npx's children running). */
function killTree(child) {
  try {
    if (process.platform === "win32")
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    /* already gone */
  }
}
process.on("SIGINT", () => {
  for (const child of active) killTree(child);
  process.exit(130);
});

/**
 * Runs a shell command. It resolves with { code, stdout, stderr }, and rejects
 * only when the command runs longer than CHECK_TIMEOUT_MS, so a stuck tool
 * becomes a visible result (with its last output) instead of a frozen screen.
 */
function run(command) {
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(command, {
      cwd: process.cwd(),
      shell: true,
      detached: process.platform !== "win32",
      windowsHide: true,
      // stdin is closed: nothing a tool does can end up waiting for input.
      stdio: ["ignore", "pipe", "pipe"],
      // Plain text output: the parsers below read it.
      env: { ...process.env, CI: "1", NO_COLOR: "1", FORCE_COLOR: "0" },
    });
    active.add(child);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      active.delete(child);
      killTree(child);
      const error = new Error(`timed out after ${seconds(CHECK_TIMEOUT_MS)}`);
      error.timedOut = true;
      error.output = `${stdout}\n${stderr}`;
      reject(error);
    }, CHECK_TIMEOUT_MS);

    const done = (code, spawnError = null) => {
      if (settled) return;
      settled = true;
      active.delete(child);
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr, spawnError });
    };
    child.on("error", (e) => done(1, e));
    child.on("close", (code) => done(code));
  });
}

// ─── The checks ─────────────────────────────────────────────────
// Each check returns { status, summary, counts?, issues?, notes?, output? }.
const passed = (summary, extra = {}) => ({
  status: "passed",
  summary,
  ...extra,
});
const failed = (summary, extra = {}) => ({
  status: "failed",
  summary,
  ...extra,
});
const couldNotRun = (summary, output = "", extra = {}) => ({
  status: "error",
  summary,
  ...(output ? { output: tail(output) } : {}),
  ...extra,
});

async function checkTsc() {
  if (!has("tsconfig.json")) return couldNotRun("tsconfig.json not found");
  if (!has("node_modules/typescript"))
    return couldNotRun("typescript is not installed (run npm install)");

  // --no-install: never let npx download the unrelated "tsc" package.
  const r = await run("npx --no-install tsc --noEmit --pretty false");
  const text = `${r.stdout}\n${r.stderr}`;

  const issues = [
    ...text.matchAll(/^(.+?)\((\d+),(\d+)\): (error|warning) (TS\d+): (.*)$/gm),
  ].map((m) => ({
    file: toPosix(m[1]),
    line: Number(m[2]),
    column: Number(m[3]),
    severity: m[4],
    code: m[5],
    message: m[6],
  }));
  for (const m of text.matchAll(/^(error|warning) (TS\d+): (.*)$/gm))
    issues.push({
      file: null,
      line: null,
      column: null,
      severity: m[1],
      code: m[2],
      message: m[3],
    });

  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.length - errors;
  const counts = { errors, warnings };

  if (r.code === 0) return passed("no type errors", { counts, issues });
  if (errors === 0)
    return couldNotRun(
      `tsc exited with code ${r.code} and no readable errors`,
      text,
    );
  const files = new Set(issues.map((i) => i.file).filter(Boolean)).size;
  return failed(`${plural(errors, "type error")} in ${plural(files, "file")}`, {
    counts,
    issues,
  });
}

async function checkLint(options) {
  if (!ESLINT_CONFIGS.some(has))
    return couldNotRun(
      "no eslint.config.js found (flat config); see the lint setup in the README",
    );
  if (!has("node_modules/eslint"))
    return couldNotRun("eslint is not installed (run npm install)");

  const r = await run("npx --no-install eslint . --format json");
  let data;
  try {
    data = JSON.parse(r.stdout);
    if (!Array.isArray(data)) throw new Error("not a report");
  } catch {
    return couldNotRun(
      `eslint produced no report (exit code ${r.code})`,
      r.stderr || r.stdout,
    );
  }

  const issues = [];
  let errors = 0;
  let warnings = 0;
  let filesWithIssues = 0;
  for (const f of data) {
    errors += f.errorCount;
    warnings += f.warningCount;
    if (f.messages.length) filesWithIssues++;
    const file = toPosix(path.relative(process.cwd(), f.filePath));
    for (const m of f.messages)
      issues.push({
        file,
        line: m.line ?? null,
        column: m.column ?? null,
        severity: m.severity === 2 ? "error" : "warning",
        code: m.ruleId ?? "eslint",
        message: m.message,
      });
  }
  const counts = { errors, warnings };
  const detail = `${plural(data.length, "file")} linted`;

  if (errors > 0 || (options.strict && warnings > 0)) {
    const parts = [plural(errors, "error"), plural(warnings, "warning")].join(
      ", ",
    );
    return failed(`${parts} in ${plural(filesWithIssues, "file")}`, {
      counts,
      issues,
    });
  }
  return passed(
    warnings ? `${plural(warnings, "warning")}, ${detail}` : `clean, ${detail}`,
    { counts, issues },
  );
}

/**
 * expo-doctor prints only the failed checks, each as a line starting with a
 * cross, with any detail on the lines that follow, plus a "N/M checks passed"
 * summary. Problems it hit while running (offline, API errors) go to stderr.
 */
function parseDoctor(text) {
  const byName = new Map();
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const mark = /^\s*[✖✗×]\s+(.*\S)\s*$/.exec(line);
    if (mark) {
      current = byName.get(mark[1]) ?? { name: mark[1], details: [] };
      byName.set(mark[1], current);
      continue;
    }
    // A failed check's explanation follows its cross line, often after a blank
    // line, and runs until the next check line: blank lines must not end it.
    if (/^\s*[✔✓]/.test(line)) {
      current = null;
      continue;
    }
    if (current && line.trim()) current.details.push(line.trim());
  }
  const summary = /(\d+)\/(\d+) checks passed/.exec(text);
  return {
    failed: [...byName.values()],
    passedCount: summary ? Number(summary[1]) : null,
    totalCount: summary ? Number(summary[2]) : null,
  };
}

async function checkDoctor() {
  if (!has("app.json") && !has("app.config.js") && !has("app.config.ts"))
    return couldNotRun("no app.json or app.config found");

  if (!has("node_modules/expo-doctor"))
    return couldNotRun("expo-doctor is not installed (run npm install)");

  const r = await run("npx --no-install expo-doctor");
  const out = stripAnsi(r.stdout);
  const err = stripAnsi(r.stderr);
  const parsed = parseDoctor(out);
  const ratio =
    parsed.passedCount !== null
      ? `${parsed.passedCount}/${parsed.totalCount} checks passed`
      : null;

  if (r.code === 0) return passed(ratio ?? "no issues found");

  const issues = parsed.failed.map((f) => ({
    file: null,
    line: null,
    column: null,
    severity: "error",
    code: "expo-doctor",
    message: f.name,
    details: f.details,
  }));
  const counts = { errors: issues.length, warnings: 0 };

  if (parsed.failed.length === 0)
    return couldNotRun(
      `expo-doctor exited with code ${r.code} and no readable result`,
      err || out,
    );

  // Checks that need the Expo API fail when offline, which says nothing about
  // the project. Report that as "could not run" rather than as a problem.
  if (NETWORK_RE.test(`${err}\n${out}`))
    return couldNotRun(
      `could not reach the Expo API (${ratio ?? "unknown"}): the failures below are not trustworthy`,
      "",
      {
        counts,
        issues,
        notes: ["expo-doctor needs internet access. Re-run when online."],
      },
    );

  return failed(
    `${plural(issues.length, "check")} failed${ratio ? ` (${ratio})` : ""}`,
    { counts, issues },
  );
}

async function checkEnv() {
  if (
    process.env.SKIP_ENV_CHECK &&
    !/^(0|false)$/i.test(process.env.SKIP_ENV_CHECK)
  )
    return passed("skipped (SKIP_ENV_CHECK is set)");
  if (!has("scripts/check-env.mjs"))
    return couldNotRun("scripts/check-env.mjs not found");

  // The same validator Metro runs before bundling, plus the .env.example sync.
  const { validateEnv } = await import(
    new URL("./check-env.mjs", import.meta.url).href
  );
  const r = validateEnv({ example: true });
  const issues = [...r.errors, ...r.warnings].map((p) => ({
    file: p.file ?? null,
    line: null,
    column: null,
    severity: p.level,
    code: p.name ?? "env",
    message: p.message,
    ...(p.hint ? { details: [p.hint] } : {}),
  }));
  const counts = { errors: r.errors.length, warnings: r.warnings.length };

  if (counts.errors)
    return failed(
      `${plural(counts.errors, "error")}, ${plural(counts.warnings, "warning")}`,
      { counts, issues },
    );
  if (r.disabled)
    return {
      status: "skipped",
      off: true,
      summary: `turned off in ${r.settingsFile} (npm run env:on to enable)`,
    };
  const used = r.vars.filter((v) => v.used).length;
  const base = r.hasSource
    ? `${plural(used, "variable")} valid (${r.mode}, from ${r.files.join(", ") || "shell variables"})`
    : "no .env here (CI): only .env.example checked";
  return passed(
    counts.warnings ? `${base}, ${plural(counts.warnings, "warning")}` : base,
    { counts, issues },
  );
}

// blocking: a failure fails the run. strictBlocks: --strict makes it blocking.
const CHECKS = [
  {
    id: "tsc",
    name: "Type-check",
    command: "tsc --noEmit",
    blocking: true,
    run: checkTsc,
  },
  {
    id: "env",
    name: "Environment",
    command: "check-env.mjs",
    blocking: true,
    run: checkEnv,
  },
  {
    id: "lint",
    name: "Lint",
    command: "eslint .",
    blocking: false,
    strictBlocks: true,
    run: checkLint,
  },
  {
    id: "doctor",
    name: "Expo Doctor",
    command: "expo-doctor",
    blocking: true,
    run: checkDoctor,
  },
];
const IDS = CHECKS.map((c) => c.id);

// ─── Arguments ──────────────────────────────────────────────────
const options = { strict: false, jsonPath: null, only: null, skip: new Set() };
const argv = process.argv.slice(2);

function idList(flag, value) {
  if (!value || value.startsWith("--"))
    fail(`${flag} needs a comma-separated list, e.g. ${flag} ${IDS.join(",")}`);
  const ids = value.split(",").map((s) => s.trim());
  const bad = ids.filter((id) => !IDS.includes(id));
  if (bad.length)
    fail(`Unknown check: ${bad.join(", ")}. Available: ${IDS.join(", ")}`);
  return ids;
}

for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--json") {
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      options.jsonPath = next;
      i++;
    } else options.jsonPath = DEFAULT_JSON_PATH;
  } else if (a === "--only") options.only = new Set(idList(a, argv[++i]));
  else if (a === "--skip")
    idList(a, argv[++i]).forEach((id) => options.skip.add(id));
  else if (a === "--strict") options.strict = true;
  else if (a === "--help") {
    say(
      fs
        .readFileSync(new URL(import.meta.url), "utf8")
        .split("*/")[0]
        .replace(/^#!.*\n/, "")
        .replace(/^\/\*\*|^ \* ?/gm, ""),
    );
    process.exit(0);
  } else
    fail(
      `Unknown option: ${a}. Options: --json [path] --only <ids> --skip <ids> --strict --help`,
    );
}
const selected = (id) =>
  (!options.only || options.only.has(id)) && !options.skip.has(id);

// ─── Preflight ──────────────────────────────────────────────────
if (!has("package.json"))
  fail("Run this from the project root (the folder with package.json).");
if (!has("node_modules"))
  fail("node_modules is missing. Run npm install first.");
if (!CHECKS.some((c) => selected(c.id))) fail("Every check was skipped.");

// ─── Result labels ──────────────────────────────────────────────
/** A failed or unrunnable check that does not block the run (lint). */
const reportedOnly = (r) =>
  !r.blocking && ["failed", "error"].includes(r.status);

const labelOf = (r) => {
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
const toneOf = (r) =>
  r.off || reportedOnly(r) || r.status === "error"
    ? yellow
    : r.status === "failed"
      ? red
      : green;

const RULE_WIDTH = Math.min(process.stdout.columns || 80, 80);
/** A header line that starts a report section: "── Title ───────────". */
const sectionRule = (title, tone) => {
  const head = `── ${title} `;
  return tone(head + "─".repeat(Math.max(3, RULE_WIDTH - head.length)));
};

// ─── Progress display ───────────────────────────────────────────
// tsc, eslint and expo-doctor report no progress of their own, so the bars are
// an estimate: time elapsed against how long the same check took on the
// previous run (kept in node_modules/.cache), and never past 99% until the
// check has really finished. Drawn only in an interactive terminal; CI logs
// and pipes get plain output.
const interactive =
  !!process.stdout.isTTY && !process.env.CI && !process.env.GITHUB_ACTIONS;
const TIMINGS_FILE = "node_modules/.cache/check-timings.json";
const DEFAULT_EXPECTED_MS = {
  tsc: 15000,
  env: 1000,
  lint: 20000,
  doctor: 20000,
};
const BAR_WIDTH = 10;

function readTimings() {
  try {
    return JSON.parse(fs.readFileSync(abs(TIMINGS_FILE), "utf8"));
  } catch {
    return {};
  }
}

function saveTimings(list) {
  const next = { ...readTimings() };
  for (const r of list)
    if (r.status === "passed" || r.status === "failed")
      next[r.id] = r.durationMs;
  try {
    fs.mkdirSync(path.dirname(abs(TIMINGS_FILE)), { recursive: true });
    fs.writeFileSync(abs(TIMINGS_FILE), JSON.stringify(next));
  } catch {
    /* timings are a nicety; never fail the run for them */
  }
}

function startProgress(ids) {
  const expected = { ...DEFAULT_EXPECTED_MS, ...readTimings() };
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

// ─── Run ────────────────────────────────────────────────────────
const startedAt = Date.now();
say("Project checks");
say("==============");
const running = CHECKS.filter((c) => selected(c.id)).map((c) => c.id);
const progress = interactive ? startProgress(running) : null;
if (!progress)
  say(
    `Running ${running.join(", ")}${running.length > 1 ? " in parallel" : ""}...`,
  );

const results = await Promise.all(
  CHECKS.map(async (check) => {
    const base = {
      id: check.id,
      name: check.name,
      command: check.command,
      blocking: check.blocking || (!!check.strictBlocks && options.strict),
      exitCode: null,
      durationMs: 0,
      counts: { errors: 0, warnings: 0 },
      issues: [],
      notes: [],
    };
    if (!selected(check.id))
      return { ...base, status: "skipped", summary: "skipped" };
    const t0 = Date.now();
    let outcome;
    try {
      outcome = await check.run(options);
    } catch (e) {
      outcome = e.timedOut
        ? couldNotRun(
            `stuck: ${e.message} (set CHECK_TIMEOUT_SECONDS to change the limit)`,
            e.output,
          )
        : couldNotRun(`the check crashed: ${e.message}`);
    }
    const result = { ...base, ...outcome, durationMs: Date.now() - t0 };
    progress?.finish(check.id, result);
    return result;
  }),
);
progress?.stop();
saveTimings(results);
const durationMs = Date.now() - startedAt;

// ─── Report ─────────────────────────────────────────────────────
// Only blocking checks decide the outcome; the rest are reported.
const anyFailed = results.some((r) => r.blocking && r.status === "failed");
const anyError = results.some((r) => r.blocking && r.status === "error");
const ok = !anyFailed && !anyError;

/** Errors first, so a warning never hides the error that fails the run. */
const errorsFirst = (issues) =>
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

const category = (r) =>
  r.off ? "off" : reportedOnly(r) ? "reported" : r.status;
const tally = results.reduce(
  (t, r) => ({ ...t, [category(r)]: (t[category(r)] ?? 0) + 1 }),
  {},
);
const WORDS = {
  passed: "passed",
  failed: "failed",
  error: "could not run",
  reported: "reported, not blocking",
  skipped: "skipped",
  off: "turned off",
};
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

// ─── JSON report ────────────────────────────────────────────────
const report = {
  version: REPORT_VERSION,
  generatedAt: new Date(startedAt).toISOString(),
  ok,
  durationMs,
  strict: options.strict,
  node: process.version,
  git: {
    commit: tryExec("git rev-parse --short HEAD"),
    branch: tryExec("git rev-parse --abbrev-ref HEAD"),
  },
  checks: results,
};
if (options.jsonPath) {
  try {
    fs.mkdirSync(path.dirname(path.resolve(options.jsonPath)), {
      recursive: true,
    });
    fs.writeFileSync(
      path.resolve(options.jsonPath),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    say(`Report written to ${toPosix(options.jsonPath)}`);
  } catch (e) {
    say(`Could not write the report: ${e.message}`);
  }
}

// ─── GitHub Actions ─────────────────────────────────────────────
if (process.env.GITHUB_ACTIONS === "true") {
  const esc = (s) =>
    String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  const escProp = (s) => esc(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

  say();
  for (const r of results) {
    // Blocking checks annotate as errors; lint (not blocking) as warnings.
    const level = r.blocking ? "error" : "warning";
    const list = r.issues
      .filter((i) => i.severity === "error")
      .slice(0, MAX_ANNOTATIONS);
    for (const i of list) {
      const props = [
        i.file ? `file=${escProp(i.file)}` : null,
        i.line ? `line=${i.line}` : null,
        i.column ? `col=${i.column}` : null,
        `title=${escProp(`${r.name}: ${i.code}`)}`,
      ]
        .filter(Boolean)
        .join(",");
      const text = i.details?.length
        ? [i.message, ...i.details].join("\n")
        : firstLine(i.message);
      say(`::${level} ${props}::${esc(text)}`);
    }
    if (r.status === "error")
      say(`::${level} title=${escProp(r.name)}::${esc(r.summary)}`);
    if (r.off)
      say(
        `::warning title=${escProp(r.name)}::${esc(`${r.name} is ${r.summary}`)}`,
      );
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    const mark = { passed: "✅", failed: "❌", error: "⚠️", skipped: "⏭️" };
    const lines = [
      `## Project checks: ${ok ? "passed" : "failed"}`,
      "",
      "| Check | Result | Details | Time |",
      "|---|---|---|---|",
      ...results.map((r) => {
        const word = r.off
          ? "turned off"
          : reportedOnly(r)
            ? "reported (not blocking)"
            : r.status;
        const icon = r.off || reportedOnly(r) ? "⚠️" : mark[r.status];
        return `| ${r.name} | ${icon} ${word} | ${r.summary} | ${r.status === "skipped" ? "" : seconds(r.durationMs)} |`;
      }),
    ];
    for (const r of results) {
      if (
        r.status === "skipped" ||
        r.issues.length === 0 ||
        r.status === "passed"
      )
        continue;
      lines.push("", `### ${r.name}`, "");
      for (const i of errorsFirst(r.issues).slice(0, 25)) {
        const where = i.file
          ? `\`${i.file}${i.line ? `:${i.line}` : ""}\` `
          : "";
        lines.push(
          `- ${where}**${i.code}** ${firstLine(i.message).replace(/\|/g, "\\|")}`,
        );
        for (const d of (i.details ?? []).slice(0, MAX_DETAIL_LINES))
          lines.push(`  - ${d.replace(/\|/g, "\\|")}`);
      }
      if (r.issues.length > 25)
        lines.push(
          `- ...and ${r.issues.length - 25} more (see the JSON report)`,
        );
    }
    try {
      fs.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `${lines.join("\n")}\n`,
      );
    } catch {
      /* the summary is a nicety; never fail the run for it */
    }
  }
}

process.exit(anyFailed ? 1 : anyError ? 2 : 0);
