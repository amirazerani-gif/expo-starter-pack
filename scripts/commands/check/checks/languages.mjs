/**
 * scripts/commands/check/checks/languages.mjs
 * The languages stay in agreement: the LANGUAGES list in
 * lib/i18n/languages.ts, one complete locale file per language, and
 * `supportedLocales` of the expo-localization plugin in app.json.
 */
import { has } from "../../../lib/paths.mjs";
import { plural } from "../../../lib/text.mjs";
import { LANGUAGES_FILE, inspect } from "../../lang/config.mjs";
import { failed, passed } from "../result.mjs";

async function check() {
  if (!has(LANGUAGES_FILE))
    return passed("no language setup here (lib/i18n/languages.ts not found)");

  const { languages, problems } = inspect();
  const issues = problems.map((p) => ({
    file: p.file,
    line: null,
    column: null,
    severity: p.level,
    code: "languages",
    message: p.message,
  }));
  const counts = {
    errors: problems.filter((p) => p.level === "error").length,
    warnings: problems.filter((p) => p.level === "warning").length,
  };
  if (counts.errors)
    return failed(
      `${plural(counts.errors, "error")}, ${plural(counts.warnings, "warning")}: npm run lang shows them`,
      { counts, issues },
    );
  const names = languages.map((l) => l.code).join(", ");
  return passed(
    `${plural(languages.length, "language")} in agreement (${names})${counts.warnings ? `, ${plural(counts.warnings, "warning")}` : ""}`,
    { counts, issues },
  );
}

export default {
  id: "languages",
  name: "Languages",
  command: "lang",
  blocking: true,
  expectedMs: 200,
  run: check,
};
