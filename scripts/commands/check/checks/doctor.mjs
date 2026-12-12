/**
 * scripts/commands/check/checks/doctor.mjs
 * expo-doctor, run from the installed package. Needs internet access.
 */
import { has } from "../../../lib/paths.mjs";
import { plural, stripAnsi } from "../../../lib/text.mjs";
import { run } from "../exec.mjs";
import { couldNotRun, failed, passed } from "../result.mjs";

const NETWORK_RE =
  /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|requires a connection/i;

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

async function check() {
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

export default {
  id: "doctor",
  name: "Expo Doctor",
  command: "expo-doctor",
  blocking: true,
  expectedMs: 20000,
  run: check,
};
