/**
 * scripts/commands/env/validate.mjs
 * Loads the environment the way Expo does and validates it against the schema.
 * validateEnv() never prints or exits, so the CLI, the Metro hook and
 * `npm run check` can all use it.
 *
 * Where values come from, the same order Expo CLI uses (first one wins):
 *   1. shell variables
 *   2. .env.<mode>.local
 *   3. .env.local            (not read in test mode)
 *   4. .env.<mode>
 *   5. .env
 * The mode is the one passed in, else NODE_ENV, else "development".
 * EXPO_NO_DOTENV makes Expo ignore the files, and this does too.
 */
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { VARS, error, warning } from "./schema.mjs";

// ─── On / off switch ────────────────────────────────────────────
export const SETTINGS_FILE = "scripts/env.config.json";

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
export function writeSettings(cwd, enabled) {
  const full = path.join(cwd, SETTINGS_FILE);
  if (enabled) {
    fs.rmSync(full, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, `${JSON.stringify({ enabled: false }, null, 2)}\n`);
}

// ─── Loading ────────────────────────────────────────────────────
export const truthy = (v) => !!v && !/^(0|false)$/i.test(v);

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
