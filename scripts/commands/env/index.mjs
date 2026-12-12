/**
 * scripts/commands/env/index.mjs
 * The `env` command: validates the EXPO_PUBLIC_* variables, and turns the
 * validation on or off.
 *
 * Besides `npm run check:env`, it runs on its own from metro.config.js before
 * every command that bakes the variables into the app (expo start, expo run:*,
 * expo export which `eas update` runs, release and EAS builds), and as the
 * "env" check of `npm run check`. Errors stop the command; warnings are
 * printed and it goes on. Production bundles (NODE_ENV=production) are
 * stricter: EXPO_PUBLIC_IS_TESTING=true, a localhost URL and a completely
 * empty environment are errors, because a mistake there ships to users.
 *
 * The on/off setting is saved in scripts/env.config.json: shared with everyone
 * who uses the repo, and applied to CI and EAS builds too. No file means on.
 */
import { parse } from "../../lib/args.mjs";
import { createFail, dim, green, red, say, yellow } from "../../lib/ui.mjs";
import {
  SETTINGS_FILE,
  readSettings,
  truthy,
  validateEnv,
  writeSettings,
} from "./validate.mjs";

const fail = createFail("env");
const MODES = ["development", "production", "test"];
const SUBCOMMANDS = ["validate", "on", "off", "status"];
const USAGE = "npm run check:env -- [validate|on|off|status] [options]";

export const help = `Usage: ${USAGE}

Validates the EXPO_PUBLIC_* variables before the app is bundled.

Subcommands:
  validate   check the variables (the default)
  off        turn the validation off (saved in ${SETTINGS_FILE})
  on         turn it back on (it is on by default)
  status     show whether it is on

Options (validate):
  --mode <mode>    development, production or test (default: NODE_ENV, else development)
  --example        also check that .env.example lists every variable of the schema
  --require-env    no environment at all is an error, even in CI
  --json           print the result as JSON

Shortcuts: npm run env:on, npm run env:off, npm run env:status
One run only: SKIP_ENV_CHECK=1 (Windows cmd: set SKIP_ENV_CHECK=1 first)

Where values come from, the same order Expo uses (first one wins): shell
variables, .env.<mode>.local, .env.local, .env.<mode>, .env.
To validate another variable, add it to scripts/commands/env/schema.mjs.

Exit codes: 0 valid (warnings allowed), 1 at least one error, 2 bad usage.`;

function switchSetting(sub) {
  const cwd = process.cwd();
  if (sub === "off") writeSettings(cwd, false);
  if (sub === "on") writeSettings(cwd, true);
  const now = readSettings(cwd);
  if (sub === "off") {
    say(
      `${yellow("[env] validation turned OFF")} ${dim(`(saved in ${SETTINGS_FILE})`)}`,
    );
    say(
      "      It stays off for everyone who uses this repo, including CI and EAS builds.",
    );
    say(`      Turn it back on: ${dim("npm run env:on")}`);
  } else if (sub === "on") {
    say(`${green("[env] validation turned ON")} ${dim("(the default)")}`);
  } else {
    say(
      now.enabled
        ? `${green("[env] validation is ON")}${now.invalid ? yellow(` (${SETTINGS_FILE} is invalid: ${now.invalid})`) : ""}`
        : `${yellow("[env] validation is OFF")} ${dim(`(${SETTINGS_FILE})`)}`,
    );
    if (truthy(process.env.SKIP_ENV_CHECK))
      say(dim("      SKIP_ENV_CHECK is set in this shell: runs are skipped."));
  }
  return 0;
}

function testingLabel(result) {
  const testing = result.vars.find((v) => v.name === "EXPO_PUBLIC_IS_TESTING");
  return testing?.value === "true" ? "testing" : "production";
}

export default async function main(argv) {
  const { values, positionals } = parse(argv, {
    options: {
      mode: { type: "string" },
      example: { type: "boolean" },
      "require-env": { type: "boolean" },
      json: { type: "boolean" },
    },
    allowPositionals: true,
    usage: USAGE,
    fail,
  });
  const [sub = "validate", ...extra] = positionals;
  if (!SUBCOMMANDS.includes(sub) || extra.length)
    fail(
      `Unknown subcommand: ${[sub, ...extra].join(" ")}. Use one of: ${SUBCOMMANDS.join(", ")}`,
      2,
    );
  if (values.mode && !MODES.includes(values.mode))
    fail(`--mode must be one of: ${MODES.join(", ")}`, 2);

  if (sub !== "validate") return switchSetting(sub);

  if (truthy(process.env.SKIP_ENV_CHECK)) {
    say(dim("[env] skipped (SKIP_ENV_CHECK is set)"));
    return 0;
  }

  const result = validateEnv({
    mode: values.mode,
    example: values.example,
    requireEnv: values["require-env"],
  });
  const failed = result.errors.length > 0;

  if (result.disabled) {
    if (values.json) say(JSON.stringify(result, null, 2));
    else
      say(
        dim(
          `[env] validation is off (${result.settingsFile}). Turn it on: npm run env:on`,
        ),
      );
    return 0;
  }

  if (values.json) {
    say(JSON.stringify(result, null, 2));
    return failed ? 1 : 0;
  }

  const from = result.files.length
    ? `from ${result.files.join(", ")}`
    : result.hasSource
      ? "from shell variables"
      : "no .env found";
  const problems = [...result.errors, ...result.warnings];

  if (!problems.length) {
    const used = result.vars
      .filter((v) => v.used && v.name.endsWith("_URL"))
      .map((v) => v.value)
      .join(", ");
    say(
      result.hasSource
        ? `${green("[env] ok")} ${dim(`(${result.mode}, ${from})`)} ${testingLabel(result)}${used ? `: ${used}` : ""}`
        : `${green("[env] ok")} ${dim("(CI: no .env to validate)")}`,
    );
    return 0;
  }

  say();
  say(`Environment check ${dim(`(mode: ${result.mode}, ${from})`)}`);
  say();
  for (const p of problems) {
    const tag = p.level === "error" ? red("ERROR") : yellow("WARN ");
    say(`  ${tag}  ${p.name ? `${p.name} ` : ""}${p.message}`);
    if (p.hint) say(`         ${dim(`-> ${p.hint}`)}`);
  }
  say();
  if (failed) {
    say(
      `${red("[env] failed")}: fix the values above${result.files.length ? ` in ${result.files[0]}` : ""} and run it again.`,
    );
    say(dim("       To skip this check once, set SKIP_ENV_CHECK=1."));
    say();
    return 1;
  }
  say(`${yellow("[env] ok with warnings")}`);
  say();
  return 0;
}
