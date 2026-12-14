/**
 * scripts/commands/lang/config.mjs
 * Reads, edits and verifies the language configuration, which lives in three
 * places that must agree: the LANGUAGES list in i18n/languages.ts, one
 * locale file per language, and `supportedLocales` of the expo-localization
 * plugin in app.json. Used by the `lang` command and the `languages` check.
 */
import fs from "node:fs";
import { abs, has } from "../../lib/paths.mjs";

export const LANGUAGES_FILE = "i18n/languages.ts";
export const LOCALES_DIR = "i18n/locales";
export const APP_JSON = "app.json";
export const SOURCE_LANGUAGE = "en";
export const CODE_RE = /^[a-z]{2,3}$/;
/** Languages written right to left. */
export const RTL_CODES = new Set([
  "ar",
  "he",
  "fa",
  "ur",
  "ps",
  "sd",
  "ug",
  "yi",
  "dv",
  "ckb",
]);

export const localeFile = (code) => `${LOCALES_DIR}/${code}.json`;
export const importName = (code) => `${code}Locale`;

const ENTRY_RE =
  /\{\s*code:\s*"([a-z]{2,3})",\s*name:\s*("(?:[^"\\]|\\.)*"),\s*rtl:\s*(true|false),\s*resource:\s*(\w+)\s*,?\s*\}/g;
const IMPORT_RE = /^import (\w+) from "\.\/locales\/([a-z]{2,3})\.json";\n/gm;
const LIST_START = "export const LANGUAGES = [\n";
const LIST_END = "] as const satisfies";

// ─── languages.ts ───────────────────────────────────────────────
export const readSource = () => fs.readFileSync(abs(LANGUAGES_FILE), "utf8");

export function parseLanguages(text) {
  const start = text.indexOf(LIST_START);
  const end = text.indexOf(LIST_END);
  if (start === -1 || end === -1 || end < start) return null;
  const body = text.slice(start + LIST_START.length, end);
  return [...body.matchAll(ENTRY_RE)].map((m) => ({
    code: m[1],
    name: JSON.parse(m[2]),
    rtl: m[3] === "true",
    resource: m[4],
  }));
}

export const parseImports = (text) =>
  [...text.matchAll(IMPORT_RE)].map((m) => ({ name: m[1], code: m[2] }));

export function addToSource(text, { code, name, rtl }) {
  if (parseLanguages(text) === null)
    throw new Error(`${LANGUAGES_FILE} no longer has a LANGUAGES list`);
  const imports = [...text.matchAll(IMPORT_RE)];
  if (!imports.length)
    throw new Error(`${LANGUAGES_FILE} has no locale imports`);

  const line = `import ${importName(code)} from "./locales/${code}.json";\n`;
  const next = imports.find((m) => m[2] > code);
  const at = next
    ? next.index
    : imports[imports.length - 1].index + imports[imports.length - 1][0].length;
  let out = text.slice(0, at) + line + text.slice(at);

  const entry = `  {\n    code: ${JSON.stringify(code)},\n    name: ${JSON.stringify(name)},\n    rtl: ${rtl},\n    resource: ${importName(code)},\n  },\n`;
  const end = out.indexOf(LIST_END);
  out = out.slice(0, end) + entry + out.slice(end);
  return out;
}

export function removeFromSource(text, code) {
  const entry = new RegExp(`  \\{\\s*code:\\s*"${code}",[^}]*\\},?\\n`, "g");
  const imp = new RegExp(
    `^import \\w+ from "\\./locales/${code}\\.json";\\n`,
    "m",
  );
  if (!entry.test(text)) throw new Error(`"${code}" is not in the list`);
  return text.replace(entry, "").replace(imp, "");
}

// ─── app.json ───────────────────────────────────────────────────
export const readAppJson = () => fs.readFileSync(abs(APP_JSON), "utf8");

/** The expo-localization plugin entry, or null. */
function pluginOf(json) {
  const plugins = json.expo?.plugins ?? [];
  const i = plugins.findIndex((p) =>
    Array.isArray(p) ? p[0] === "expo-localization" : p === "expo-localization",
  );
  return i === -1 ? null : { plugins, i, entry: plugins[i] };
}

/** The codes listed in supportedLocales, or null when there is no list. */
export function supportedLocalesOf(raw) {
  const found = pluginOf(JSON.parse(raw));
  if (!found) return { plugin: false, codes: null };
  const options = Array.isArray(found.entry) ? found.entry[1] : undefined;
  const list = options?.supportedLocales;
  if (Array.isArray(list)) return { plugin: true, codes: list };
  if (list && typeof list === "object") {
    const all = Object.values(list).flat();
    return { plugin: true, codes: [...new Set(all)], perPlatform: list };
  }
  return { plugin: true, codes: null };
}

/** app.json text with supportedLocales set to `codes`. */
export function syncAppJson(raw, codes) {
  const json = JSON.parse(raw);
  json.expo ??= {};
  json.expo.plugins ??= [];
  const found = pluginOf(json);
  if (!found) {
    json.expo.plugins.push(["expo-localization", { supportedLocales: codes }]);
  } else {
    const options = Array.isArray(found.entry) ? { ...found.entry[1] } : {};
    const list = options.supportedLocales;
    options.supportedLocales =
      list && !Array.isArray(list) && typeof list === "object"
        ? Object.fromEntries(Object.keys(list).map((k) => [k, codes]))
        : codes;
    found.plugins[found.i] = ["expo-localization", options];
  }
  // Keep the list on one line, as Prettier writes it.
  return `${JSON.stringify(json, null, 2)}\n`.replace(
    /"supportedLocales": \[([^\]]*)\]/g,
    (_, body) =>
      `"supportedLocales": [${body
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
        .join(", ")}]`,
  );
}

// ─── Locale files ───────────────────────────────────────────────
export function readLocale(code) {
  const file = localeFile(code);
  if (!has(file)) return { file, missing: true };
  try {
    return { file, data: JSON.parse(fs.readFileSync(abs(file), "utf8")) };
  } catch (e) {
    return { file, invalid: String(e.message).split("\n")[0] };
  }
}

export function flatten(obj, prefix = "") {
  const out = {};
  for (const [k, v] of Object.entries(obj ?? {})) {
    if (v && typeof v === "object")
      Object.assign(out, flatten(v, `${prefix}${k}.`));
    else out[`${prefix}${k}`] = v;
  }
  return out;
}

const placeholders = (s) =>
  String(s)
    .match(/\{\{\s*\w+\s*\}\}/g)
    ?.map((p) => p.replace(/\s/g, ""))
    .sort()
    .join(",") ?? "";

export function listLocaleFiles() {
  if (!has(LOCALES_DIR)) return [];
  return fs
    .readdirSync(abs(LOCALES_DIR))
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5));
}

// ─── The comparison ─────────────────────────────────────────────
/**
 * Compares the list, the locale files and app.json.
 * Returns { languages, problems: [{ level, file, message }] }.
 */
export function inspect() {
  const problems = [];
  const add = (level, file, message) => problems.push({ level, file, message });

  if (!has(LANGUAGES_FILE)) {
    add("error", LANGUAGES_FILE, "file not found");
    return { languages: [], problems };
  }
  const text = readSource();
  const languages = parseLanguages(text);
  if (!languages || !languages.length) {
    add(
      "error",
      LANGUAGES_FILE,
      "could not read the LANGUAGES list (expected one { code, name, rtl, resource } entry per language)",
    );
    return { languages: languages ?? [], problems };
  }

  const imports = parseImports(text);
  const codes = languages.map((l) => l.code);
  if (new Set(codes).size !== codes.length)
    add("error", LANGUAGES_FILE, "a language code is listed twice");
  if (!codes.includes(SOURCE_LANGUAGE))
    add(
      "error",
      LANGUAGES_FILE,
      `"${SOURCE_LANGUAGE}" must stay in the list: it is the source language and the fallback`,
    );

  for (const l of languages) {
    const imported = imports.find((i) => i.name === l.resource);
    if (!imported)
      add(
        "error",
        LANGUAGES_FILE,
        `"${l.code}" uses ${l.resource}, which is not imported from ./locales/`,
      );
    else if (imported.code !== l.code)
      add(
        "error",
        LANGUAGES_FILE,
        `"${l.code}" uses the locale file of "${imported.code}"`,
      );
    if (RTL_CODES.has(l.code) && !l.rtl)
      add(
        "warning",
        LANGUAGES_FILE,
        `"${l.code}" is usually written right to left, but rtl is false`,
      );
  }
  for (const i of imports)
    if (!codes.includes(i.code))
      add(
        "error",
        LANGUAGES_FILE,
        `locales/${i.code}.json is imported but has no entry in the list`,
      );

  // Locale files against the source language.
  const source = readLocale(SOURCE_LANGUAGE);
  const sourceFlat = source.data ? flatten(source.data) : null;
  if (!sourceFlat)
    add(
      "error",
      source.file,
      source.missing ? "file not found" : `invalid JSON: ${source.invalid}`,
    );
  for (const l of languages) {
    if (l.code === SOURCE_LANGUAGE || !sourceFlat) continue;
    const loc = readLocale(l.code);
    if (loc.missing) {
      add("error", loc.file, "file not found");
      continue;
    }
    if (loc.invalid) {
      add("error", loc.file, `invalid JSON: ${loc.invalid}`);
      continue;
    }
    const flat = flatten(loc.data);
    const missing = Object.keys(sourceFlat).filter((k) => !(k in flat));
    const extra = Object.keys(flat).filter((k) => !(k in sourceFlat));
    const list = (a) =>
      `${a.slice(0, 4).join(", ")}${a.length > 4 ? `, and ${a.length - 4} more` : ""}`;
    if (missing.length)
      add(
        "error",
        loc.file,
        `missing ${missing.length} key${missing.length === 1 ? "" : "s"} that en.json has: ${list(missing)}`,
      );
    if (extra.length)
      add(
        "warning",
        loc.file,
        `${extra.length} key${extra.length === 1 ? "" : "s"} not in en.json: ${list(extra)}`,
      );
    for (const k of Object.keys(flat)) {
      if (!(k in sourceFlat)) continue;
      if (String(flat[k]).trim() === "")
        add("error", loc.file, `"${k}" is empty`);
      else if (placeholders(flat[k]) !== placeholders(sourceFlat[k]))
        add(
          "error",
          loc.file,
          `"${k}" must contain the same {{placeholders}} as en.json`,
        );
    }
  }
  for (const code of listLocaleFiles())
    if (!codes.includes(code))
      add(
        "warning",
        localeFile(code),
        "not in the language list (npm run lang -- add " + code + " to use it)",
      );

  // app.json
  if (!has(APP_JSON)) {
    add("error", APP_JSON, "file not found");
  } else {
    let sup;
    try {
      sup = supportedLocalesOf(readAppJson());
    } catch (e) {
      add(
        "error",
        APP_JSON,
        `invalid JSON: ${String(e.message).split("\n")[0]}`,
      );
    }
    if (sup) {
      if (!sup.plugin)
        add(
          "error",
          APP_JSON,
          'the "expo-localization" plugin is missing from plugins',
        );
      else if (!sup.codes)
        add(
          "error",
          APP_JSON,
          "the expo-localization plugin has no supportedLocales",
        );
      else {
        const missing = codes.filter((c) => !sup.codes.includes(c));
        const extra = sup.codes.filter((c) => !codes.includes(c));
        if (missing.length)
          add(
            "error",
            APP_JSON,
            `supportedLocales is missing ${missing.join(", ")}`,
          );
        if (extra.length)
          add(
            "error",
            APP_JSON,
            `supportedLocales lists ${extra.join(", ")}, which the app does not ship`,
          );
      }
    }
  }

  return { languages, problems };
}
