/**
 * scripts/commands/check/checks/env.mjs
 * The EXPO_PUBLIC_* validation (the `env` command), plus the .env.example sync.
 */
import { has } from "../../../lib/paths.mjs";
import { plural } from "../../../lib/text.mjs";
import { validateEnv } from "../../env/validate.mjs";
import { couldNotRun, failed, passed } from "../result.mjs";

async function check() {
  if (
    process.env.SKIP_ENV_CHECK &&
    !/^(0|false)$/i.test(process.env.SKIP_ENV_CHECK)
  )
    return passed("skipped (SKIP_ENV_CHECK is set)");
  if (!has("scripts/commands/env/validate.mjs"))
    return couldNotRun("scripts/commands/env/validate.mjs not found");

  const r = validateEnv({ example: true });
  if (r.disabled)
    return {
      status: "skipped",
      off: true,
      summary: `turned off in ${r.settingsFile} (npm run env:on to enable)`,
    };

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
  const used = r.vars.filter((v) => v.used).length;
  const base = r.hasSource
    ? `${plural(used, "variable")} valid (${r.mode}, from ${r.files.join(", ") || "shell variables"})`
    : "no .env here (CI): only .env.example checked";
  return passed(
    counts.warnings ? `${base}, ${plural(counts.warnings, "warning")}` : base,
    { counts, issues },
  );
}

export default {
  id: "env",
  name: "Environment",
  command: "env validate",
  blocking: true,
  expectedMs: 1000,
  run: check,
};
