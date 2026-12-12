/**
 * scripts/commands/check/index.mjs
 * The `check` command: runs the project's health checks together and prints
 * one combined report. The same command runs on your machine and in CI
 * (.github/workflows/ci.yml).
 *
 * The checks live in ./checks (one file each, listed in checks/index.mjs).
 * Blocking means the run fails if that check fails. Non-blocking problems
 * (lint) are always shown in the report, annotated in GitHub, and saved in the
 * JSON file, but never change the exit code unless --strict is passed. Every
 * check always runs: one failing never stops the others.
 *
 * The checks run in parallel. In an interactive terminal a progress bar per
 * check is drawn while they run (an estimate, see progress.mjs), then the
 * report is printed in one piece. Each check is stopped after 180 seconds
 * (CHECK_TIMEOUT_SECONDS changes it) and reported as stuck, with its last
 * output, so a hung tool can never freeze the run.
 *
 * Exit codes (only blocking checks count):
 *   0   no blocking check failed
 *   1   a blocking check found problems
 *   2   bad usage, or a blocking check could not run (missing config, no
 *       network for expo-doctor) and no blocking check failed
 */
import { parse } from "../../lib/args.mjs";
import { has } from "../../lib/paths.mjs";
import { createFail, say } from "../../lib/ui.mjs";
import { CHECKS } from "./checks/index.mjs";
import { emitGithub } from "./github.mjs";
import { isInteractive, saveTimings, startProgress } from "./progress.mjs";
import { printReport, writeJsonReport } from "./report.mjs";
import { couldNotRun } from "./result.mjs";
import { CHECK_TIMEOUT_MS } from "./exec.mjs";

const failWith = createFail("check");
const fail = (message) => failWith(message, 2);
const DEFAULT_JSON_PATH = "check-report.json";
const IDS = CHECKS.map((c) => c.id);
const USAGE = "npm run check -- [options]";

export const help = `Usage: ${USAGE}

Runs the project checks in parallel and prints one combined report.

Checks (ids for --only and --skip):
${CHECKS.map((c) => `  ${c.id.padEnd(8)} ${c.command.padEnd(16)} ${c.blocking ? "blocking" : "reported, not blocking"}`).join("\n")}

Options:
  --only <ids>     run only these checks (comma-separated)
  --skip <ids>     run everything except these
  --json [path]    also write a JSON report (default: check-report.json)
  --strict         lint becomes blocking too, and its warnings count as failures

A blocking check that fails fails the run. Every check always runs, and each
one is stopped after ${CHECK_TIMEOUT_MS / 1000}s (set CHECK_TIMEOUT_SECONDS to change it).

Exit codes: 0 no blocking check failed, 1 a blocking check found problems,
2 bad usage or a blocking check could not run.`;

/** "--json" without a path means the default path: put it in for the parser. */
function withDefaultJsonPath(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    out.push(argv[i]);
    if (argv[i] === "--json") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) out.push(DEFAULT_JSON_PATH);
    }
  }
  return out;
}

function idList(flag, values) {
  const ids = values.flatMap((v) => v.split(",")).map((s) => s.trim());
  if (ids.some((id) => !id))
    fail(`${flag} needs a comma-separated list, e.g. ${flag} ${IDS.join(",")}`);
  const bad = ids.filter((id) => !IDS.includes(id));
  if (bad.length)
    fail(`Unknown check: ${bad.join(", ")}. Available: ${IDS.join(", ")}`);
  return new Set(ids);
}

export default async function main(argv) {
  const { values } = parse(withDefaultJsonPath(argv), {
    options: {
      only: { type: "string", multiple: true },
      skip: { type: "string", multiple: true },
      json: { type: "string" },
      strict: { type: "boolean" },
    },
    usage: USAGE,
    fail: failWith,
  });
  const options = { strict: !!values.strict };
  const only = values.only ? idList("--only", values.only) : null;
  const skip = values.skip ? idList("--skip", values.skip) : new Set();
  const selected = (id) => (!only || only.has(id)) && !skip.has(id);

  // Preflight.
  if (!has("package.json"))
    fail("Run this from the project root (the folder with package.json).");
  if (!has("node_modules"))
    fail("node_modules is missing. Run npm install first.");
  if (!CHECKS.some((c) => selected(c.id))) fail("Every check was skipped.");

  // Run.
  const startedAt = Date.now();
  say("Project checks");
  say("==============");
  const running = CHECKS.filter((c) => selected(c.id));
  const progress = isInteractive() ? startProgress(running) : null;
  if (!progress)
    say(
      `Running ${running.map((c) => c.id).join(", ")}${running.length > 1 ? " in parallel" : ""}...`,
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

  // Report. Only blocking checks decide the outcome; the rest are reported.
  const anyFailed = results.some((r) => r.blocking && r.status === "failed");
  const anyError = results.some((r) => r.blocking && r.status === "error");
  const ok = !anyFailed && !anyError;

  printReport(results, { ok, durationMs });
  if (values.json)
    writeJsonReport(values.json, {
      results,
      ok,
      durationMs,
      startedAt,
      strict: options.strict,
    });
  if (process.env.GITHUB_ACTIONS === "true") emitGithub(results, { ok });

  return anyFailed ? 1 : anyError ? 2 : 0;
}
