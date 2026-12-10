#!/usr/bin/env node
/**
 * scripts/check-env.mjs
 * Validates the EXPO_PUBLIC_* environment variables before the app starts, so
 * a typo or a leftover placeholder fails with a clear message instead of a
 * confusing runtime error (or, worse, a silent fallback to production).
 *
 *   node scripts/check-env.mjs                   validate for mode "development"
 *   node scripts/check-env.mjs --mode production validate as a production build
 *   node scripts/check-env.mjs --example         also check .env.example is in sync
 *   node scripts/check-env.mjs --require-env     missing env is an error even in CI
 *   node scripts/check-env.mjs --json            print the result as JSON
 *
 * Turning it off and on (on by default):
 *   npm run env:off        turn the validation off
 *   npm run env:on         turn it back on
 *   npm run env:status     show whether it is on
 * (the same as node scripts/check-env.mjs --off / --on / --status)
 * The setting is saved in scripts/check-env.config.json, so it is shared with
 * everyone who uses the repo and applies to CI and EAS builds too (a missing
 * file means "on"). For a single run, set SKIP_ENV_CHECK=1 instead.
 *
 * It runs automatically from metro.config.js. Every command that bakes
 * EXPO_PUBLIC_* values into the app loads that file first, so it is checked on:
 *   npx expo start, npx expo run:android / run:ios, npm start and friends,
 *   npx expo export (this is what `eas update` runs), native release builds
 *   and EAS builds (EAS bundles the JavaScript early, before the native build).
 * It also runs as the "env" check of `npm run check`. Errors stop the command;
 * warnings are printed and it goes on.
 *
 * Production bundles (NODE_ENV=production: export, `eas update`, release and
 * EAS builds) are stricter, because a mistake ships to users: EXPO_PUBLIC_IS_TESTING=true,
 * a localhost URL and a completely empty environment are all errors.
 *
 * Where values come from, the same order Expo CLI uses (first one wins):
 *   1. shell variables
 *   2. .env.<mode>.local
 *   3. .env.local            (not read in test mode)
 *   4. .env.<mode>
 *   5. .env
 * The mode is --mode, else NODE_ENV, else "development". Setting
 * EXPO_NO_DOTENV makes Expo ignore the files, and this script does too.
 *
 * One-off bypass: SKIP_ENV_CHECK=1 (bash: SKIP_ENV_CHECK=1 npm start, Windows
 * cmd: set SKIP_ENV_CHECK=1 first, then run the command).
 *
 * Limits: it checks the values Metro is about to bake in, wherever they come
 * from (.env files, the shell, or EAS environment variables). It cannot know
 * which server you meant: a valid URL that points at the wrong one passes.
 *
 * To validate another variable, add an entry to VARS below. Metro only inlines
 * `process.env.EXPO_PUBLIC_X` written out literally, so the app code must read
 * each variable by its full name too.
 *
 * Exit codes: 0 valid (warnings allowed), 1 at least one error, 2 bad usage.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

// ─── Schema ─────────────────────────────────────────────────────
const MODES = ["development", "production", "test"];
/** Values copied from .env.example that were never replaced. */
const PLACEHOLDER_RE = /REPLACE_WITH|YOUR_[A-Z0-9_]+|<[^>]*>/i;
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])$/i;

const error = (message, hint) => ({ level: "error", message, hint });
const warning = (message, hint) => ({ level: "warning", message, hint });

const isTesting = (env) => env.EXPO_PUBLIC_IS_TESTING === "true";

/** A variable holding an API root URL, only used while `usedWhen` is true. */
function urlVar(name, { usedWhen, unusedNote, example }) {
  return {
    name,
    // Which URL is in use depends on this flag, so it is checked first.
    dependsOn: "EXPO_PUBLIC_IS_TESTING",
    usedWhen,
    unusedNote,
    check(value, env, { mode }) {
      if (!value)
        return [
          error(
            "is required but missing or empty",
            `set it in .env, for example ${example}`,
          ),
        ];
      if (PLACEHOLDER_RE.test(value))
        return [
          error(
            `is still a placeholder: ${value}`,
            `replace it with a real URL, for example ${example}`,
          ),
        ];
      let url;
      try {
        url = new URL(value);
      } catch {
        return [
          error(
            `is not a valid URL: ${value}`,
            `include the scheme, for example ${example}`,
          ),
        ];
      }
      if (url.protocol !== "http:" && url.protocol !== "https:")
        return [
          error(
            `must start with http:// or https://, got ${url.protocol}//`,
            `for example ${example}`,
          ),
        ];
      const out = [];
      if (mode === "production" && LOCAL_HOST_RE.test(url.hostname))
        return [
          error(
            `points at ${url.hostname} in a production bundle`,
            "users cannot reach your computer: use the real server URL",
          ),
        ];
      if (isTesting(env) && LOCAL_HOST_RE.test(url.hostname))
        out.push(
          warning(
            `points at ${url.hostname}, which a physical phone cannot reach`,
            "use your computer's LAN IP instead (the Android emulator uses 10.0.2.2)",
          ),
        );
      if (!isTesting(env) && url.protocol === "http:")
        out.push(
          warning(
            "uses http:// in production mode",
            "use https:// for production builds: iOS and Android block plain http by default",
          ),
        );
      return out;
    },
  };
}

/**
 * The variables the app reads. `check(value, env)` returns problems; a
 * variable with `usedWhen` is skipped (and only noted) while it is not in use.
 */
export const VARS = [
  {
    name: "EXPO_PUBLIC_IS_TESTING",
    check(value, _env, { mode }) {
      if (value === undefined || value === "")
        return [
          warning(
            'is not set: the app treats it as "false" and uses the production URL',
            "set it to true (dev / mock URL) or false (production URL)",
          ),
        ];
      if (value !== "true" && value !== "false")
        return [
          error(
            `must be exactly "true" or "false", got "${value}"`,
            'the app only treats the exact text "true" as testing: anything else silently means production',
          ),
        ];
      if (value === "true" && mode === "production")
        return [
          error(
            'is "true" in a production bundle: it would ship the dev / mock URL to users',
            "set it to false (for eas update, check the environment you passed to --environment)",
          ),
        ];
      return [];
    },
  },
  urlVar("EXPO_PUBLIC_API_DEV_URL", {
    usedWhen: isTesting,
    unusedNote: "not used: EXPO_PUBLIC_IS_TESTING is not true",
    example: "http://192.168.1.20:4010",
  }),
  urlVar("EXPO_PUBLIC_API_BASE_URL", {
    usedWhen: (env) => !isTesting(env),
    unusedNote: "not used: EXPO_PUBLIC_IS_TESTING is true",
    example: "https://api.yourapp.com/api",
  }),
];

// ─── On / off switch ────────────────────────────────────────────
const SETTINGS_FILE = "scripts/check-env.config.json";

/** { enabled, file, exists, invalid? }. A missing file means enabled. */
export function readSettings(cwd = process.cwd()) {
  const full = path.join(cwd, SETTINGS_FILE);
  try {
    const data = JSON.parse(fs.readFileSync(full, "utf8"));
    return {
      enabled: data.enabled !== false,
      file: SETTINGS_FILE,
      exists: true,
    };
  } catch (e) {
    if (e.code === "ENOENT")
      return { enabled: true, file: SETTINGS_FILE, exists: false };
    // A broken file must not silently switch validation off.
    return {
      enabled: true,
      file: SETTINGS_FILE,
      exists: true,
      invalid: e.message,
    };
  }
}

/** Turning it on removes the file: no file is the default state. */
function writeSettings(cwd, enabled) {
  const full = path.join(cwd, SETTINGS_FILE);
  if (enabled) {
    fs.rmSync(full, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, `${JSON.stringify({ enabled: false }, null, 2)}\n`);
}

// ─── Loading ────────────────────────────────────────────────────
const truthy = (v) => !!v && !/^(0|false)$/i.test(v);

function readEnvFile(cwd, file) {
  const full = path.join(cwd, file);
  if (!fs.existsSync(full)) return null;
  try {
    return parseEnv(fs.readFileSync(full, "utf8"));
  } catch (e) {
    return { __error: e.message };
  }
}

/**
 * Validates the environment and returns the result; it never prints or exits.
 * Options: cwd, mode, systemEnv (defaults to process.env), example (also
 * check that .env.example lists every variable of the schema) and requireEnv
 * (no environment at all is an error even when CI is set).
 */
export function validateEnv({
  cwd = process.cwd(),
  mode,
  systemEnv = process.env,
  example = false,
  requireEnv = false,
} = {}) {
  mode ??= systemEnv.NODE_ENV || "development";
  const settings = readSettings(cwd);
  if (!settings.enabled)
    return {
      mode,
      disabled: true,
      settingsFile: settings.file,
      files: [],
      hasSource: false,
      exampleChecked: false,
      vars: [],
      errors: [],
      warnings: [],
    };
  const problems = []; // { name, level, message, hint, file }
  if (settings.invalid)
    problems.push({
      name: null,
      file: settings.file,
      ...warning(
        `${settings.file} is not valid JSON (${settings.invalid}): validation stays on`,
      ),
    });
  const files = [];
  const values = new Map(); // name -> { value, source }

  // Files, lowest priority first, so later ones overwrite earlier ones.
  const wanted = [
    `.env.${mode}.local`,
    mode !== "test" && ".env.local",
    `.env.${mode}`,
    ".env",
  ].filter(Boolean);
  if (!truthy(systemEnv.EXPO_NO_DOTENV)) {
    for (const file of [...wanted].reverse()) {
      const parsed = readEnvFile(cwd, file);
      if (!parsed) continue;
      if (parsed.__error) {
        problems.push({
          name: null,
          file,
          ...error(`could not read ${file}: ${parsed.__error}`),
        });
        continue;
      }
      files.push(file);
      for (const [k, v] of Object.entries(parsed))
        values.set(k, { value: v, source: file });
    }
  }
  files.reverse(); // highest priority first, like the list above

  // Shell variables beat every file.
  for (const [k, v] of Object.entries(systemEnv))
    if (v !== undefined && k.startsWith("EXPO_PUBLIC_"))
      values.set(k, { value: v, source: "shell" });

  // Expo expands $VAR and ${VAR} in values that come from files.
  const lookup = (n) => values.get(n)?.value ?? systemEnv[n] ?? "";
  for (const entry of values.values())
    if (entry.source !== "shell" && entry.value.includes("$"))
      entry.value = entry.value.replace(
        /\$\{([A-Za-z_]\w*)\}|\$([A-Za-z_]\w*)/g,
        (_, a, b) => lookup(a ?? b),
      );

  const env = Object.fromEntries([...values].map(([k, v]) => [k, v.value]));
  const hasSource =
    files.length > 0 || [...values.values()].some((v) => v.source === "shell");

  if (!hasSource) {
    if (systemEnv.CI && !requireEnv && mode !== "production") {
      // A fresh CI checkout has no .env: nothing to validate, not a failure.
    } else {
      problems.push({
        name: null,
        file: null,
        ...error(
          `no environment found: none of ${wanted.join(", ")} exists and no EXPO_PUBLIC_* variable is set`,
          "copy .env.example to .env and edit it (on EAS or CI, set the EXPO_PUBLIC_* variables in the build environment)",
        ),
      });
    }
  }

  // Variables.
  const vars = [];
  if (hasSource) {
    for (const def of VARS) {
      const entry = values.get(def.name);
      // A broken flag makes "which URL is used" unknown: report the flag only,
      // not a second error about a URL the user may not even need.
      const blocked =
        def.dependsOn &&
        problems.some((p) => p.level === "error" && p.name === def.dependsOn);
      const used = !blocked && (def.usedWhen ? def.usedWhen(env) : true);
      const found = used ? def.check(entry?.value, env, { mode }) : [];
      for (const p of found)
        problems.push({
          name: def.name,
          file: entry?.source === "shell" ? null : (entry?.source ?? ".env"),
          ...p,
        });
      vars.push({
        name: def.name,
        value: entry?.value ?? null,
        source: entry?.source ?? null,
        used,
        note: used
          ? null
          : blocked
            ? `not checked until ${def.dependsOn} is fixed`
            : def.unusedNote,
        status: found.some((p) => p.level === "error")
          ? "error"
          : found.length
            ? "warning"
            : used
              ? "ok"
              : blocked
                ? "skipped"
                : "unused",
      });
    }
  }

  // .env.example must list every variable of the schema (template integrity).
  let exampleChecked = false;
  if (example) {
    const listed = readEnvFile(cwd, ".env.example");
    if (listed && !listed.__error) {
      exampleChecked = true;
      const known = new Set(VARS.map((v) => v.name));
      for (const name of known)
        if (!(name in listed))
          problems.push({
            name,
            file: ".env.example",
            ...error(
              "is in the schema but missing from .env.example",
              "add a line for it, so people who copy the file know it exists",
            ),
          });
      for (const name of Object.keys(listed))
        if (name.startsWith("EXPO_PUBLIC_") && !known.has(name))
          problems.push({
            name,
            file: ".env.example",
            ...warning(
              "is in .env.example but not in the schema",
              "add it to VARS in scripts/check-env.mjs so it is validated",
            ),
          });
    }
  }

  return {
    mode,
    disabled: false,
    files,
    hasSource,
    exampleChecked,
    vars,
    errors: problems.filter((p) => p.level === "error"),
    warnings: problems.filter((p) => p.level === "warning"),
  };
}

// ─── Command line ───────────────────────────────────────────────
function main() {
  const useColor =
    !process.env.NO_COLOR &&
    (process.stdout.isTTY || !!process.env.FORCE_COLOR);
  const paint = (code, s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);
  const green = (s) => paint(32, s);
  const red = (s) => paint(31, s);
  const yellow = (s) => paint(33, s);
  const dim = (s) => paint(2, s);
  const say = (s = "") => console.log(s);
  const usage = (s) => {
    console.error(`\n[env] ${s}\n`);
    process.exit(2);
  };

  const argv = process.argv.slice(2);
  let mode;
  let json = false;
  let example = false;
  let requireEnv = false;
  let switchTo = null; // "on" | "off" | "status"
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--mode") {
      mode = argv[++i];
      if (!MODES.includes(mode))
        usage(`--mode must be one of: ${MODES.join(", ")}`);
    } else if (a === "--json") json = true;
    else if (a === "--example") example = true;
    else if (a === "--require-env") requireEnv = true;
    else if (a === "--on") switchTo = "on";
    else if (a === "--off") switchTo = "off";
    else if (a === "--status") switchTo = "status";
    else if (a === "--help") {
      say(
        fs
          .readFileSync(fileURLToPath(import.meta.url), "utf8")
          .split("*/")[0]
          .replace(/^#!.*\n/, "")
          .replace(/^\/\*\*|^ \* ?/gm, ""),
      );
      process.exit(0);
    } else
      usage(
        `Unknown option: ${a}. Options: --on --off --status --mode <mode> --example --require-env --json --help`,
      );
  }

  if (switchTo) {
    const cwd = process.cwd();
    if (switchTo === "off") writeSettings(cwd, false);
    if (switchTo === "on") writeSettings(cwd, true);
    const now = readSettings(cwd);
    if (switchTo === "off") {
      say(
        `${yellow("[env] validation turned OFF")} ${dim(`(saved in ${SETTINGS_FILE})`)}`,
      );
      say(
        "      It stays off for everyone who uses this repo, including CI and EAS builds.",
      );
      say(`      Turn it back on: ${dim("npm run env:on")}`);
    } else if (switchTo === "on") {
      say(`${green("[env] validation turned ON")} ${dim("(the default)")}`);
    } else {
      say(
        now.enabled
          ? `${green("[env] validation is ON")}${now.invalid ? yellow(` (${SETTINGS_FILE} is invalid: ${now.invalid})`) : ""}`
          : `${yellow("[env] validation is OFF")} ${dim(`(${SETTINGS_FILE})`)}`,
      );
      if (truthy(process.env.SKIP_ENV_CHECK))
        say(
          dim("      SKIP_ENV_CHECK is set in this shell: runs are skipped."),
        );
    }
    process.exit(0);
  }

  if (truthy(process.env.SKIP_ENV_CHECK)) {
    say(`${dim("[env] skipped (SKIP_ENV_CHECK is set)")}`);
    process.exit(0);
  }

  const result = validateEnv({ mode, example, requireEnv });
  const failed = result.errors.length > 0;

  if (result.disabled) {
    if (json) say(JSON.stringify(result, null, 2));
    else
      say(
        dim(
          `[env] validation is off (${result.settingsFile}). Turn it on: npm run env:on`,
        ),
      );
    process.exit(0);
  }

  if (json) {
    say(JSON.stringify(result, null, 2));
    process.exit(failed ? 1 : 0);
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
        ? `${green("[env] ok")} ${dim(`(${result.mode}, ${from})`)} ${isTestingLabel(result)}${used ? `: ${used}` : ""}`
        : `${green("[env] ok")} ${dim("(CI: no .env to validate)")}`,
    );
    process.exit(0);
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
    process.exit(1);
  }
  say(`${yellow("[env] ok with warnings")}`);
  say();
  process.exit(0);
}

function isTestingLabel(result) {
  const testing = result.vars.find((v) => v.name === "EXPO_PUBLIC_IS_TESTING");
  return testing?.value === "true" ? "testing" : "production";
}

// Run only when started from the command line, not when imported by check.mjs.
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
)
  main();
