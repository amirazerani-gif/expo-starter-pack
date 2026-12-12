/**
 * scripts/commands/check/checks/lint.mjs
 * Lint with eslint. Reported, but it does not fail the run unless --strict.
 */
import path from "node:path";
import { has, toPosix } from "../../../lib/paths.mjs";
import { plural } from "../../../lib/text.mjs";
import { run } from "../exec.mjs";
import { couldNotRun, failed, passed } from "../result.mjs";

const ESLINT_CONFIGS = [
  "eslint.config.js",
  "eslint.config.mjs",
  "eslint.config.cjs",
  "eslint.config.ts",
];

async function check(options) {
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

export default {
  id: "lint",
  name: "Lint",
  command: "eslint .",
  blocking: false,
  strictBlocks: true, // --strict makes it blocking
  expectedMs: 20000,
  run: check,
};
