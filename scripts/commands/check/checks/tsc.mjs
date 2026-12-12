/**
 * scripts/commands/check/checks/tsc.mjs
 * Type-check with `tsc --noEmit`.
 */
import { has, toPosix } from "../../../lib/paths.mjs";
import { plural } from "../../../lib/text.mjs";
import { run } from "../exec.mjs";
import { couldNotRun, failed, passed } from "../result.mjs";

async function check() {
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

export default {
  id: "tsc",
  name: "Type-check",
  command: "tsc --noEmit",
  blocking: true,
  expectedMs: 15000,
  run: check,
};
