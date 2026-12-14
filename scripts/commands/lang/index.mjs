/**
 * scripts/commands/lang/index.mjs
 * The `lang` command: lists, adds and removes the app's languages, keeping
 * the three places that describe them in agreement (see ./config.mjs).
 *
 *   npm run lang                  list the languages and check they agree
 *   npm run lang -- add fr        add French
 *   npm run lang -- remove fr     remove it
 *
 * It edits lib/i18n/languages.ts, the locale files and app.json. Nothing
 * else needs to change. It does not need a clean git tree: review the result
 * with git diff, and undo with git restore . && git clean -fd.
 */
import fs from "node:fs";
import { parse } from "../../lib/args.mjs";
import { abs, has } from "../../lib/paths.mjs";
import { bold, createFail, dim, green, red, say, yellow } from "../../lib/ui.mjs";
import {
  APP_JSON,
  CODE_RE,
  LANGUAGES_FILE,
  RTL_CODES,
  SOURCE_LANGUAGE,
  addToSource,
  inspect,
  localeFile,
  parseLanguages,
  readAppJson,
  readSource,
  removeFromSource,
  syncAppJson,
} from "./config.mjs";

const fail = createFail("lang");
const SUBCOMMANDS = ["list", "add", "remove"];
const USAGE = "npm run lang -- [list|add <code>|remove <code>] [options]";

export const help = `Usage: ${USAGE}

Manages the languages of the app. The list lives in ${LANGUAGES_FILE}; the
command keeps it, the locale files and app.json (the supportedLocales of the
expo-localization plugin) in agreement.

Subcommands:
  list              show the languages and check they agree (the default)
  add <code>        add a language
  remove <code>     remove a language

Options (add):
  --name <text>     the language written in itself, e.g. "Français"
                    (default: the name Node knows for the code)
  --rtl, --ltr      the writing direction (default: right to left for ar, he,
                    fa, ur and similar, otherwise left to right)

Options (remove):
  --keep-file       keep the locale file (it is deleted by default)

A code is 2 or 3 letters (fr, es, pt, ckb). A regional variant such as pt-BR
uses the plain code, because the app matches the device's language.

add creates lib/i18n/locales/<code>.json as a copy of en.json: translate its
values, keep the keys. ${SOURCE_LANGUAGE} is the source language and the fallback, and cannot be removed.
After add or remove, rebuild the native app: supportedLocales is native config.

Exit codes: 0 done (list: everything agrees), 1 a problem was found, 2 bad usage.`;

function defaultName(code) {
  try {
    const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
    if (name && name !== code) return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
  } catch {}
  return null;
}

function print(problems) {
  for (const p of problems) {
    const tag = p.level === "error" ? red("error  ") : yellow("warning");
    say(`  ${tag} ${p.file}: ${p.message}`);
  }
}

function list() {
  const { languages, problems } = inspect();
  say(bold("Languages"));
  const w = Math.max(4, ...languages.map((l) => l.code.length));
  for (const l of languages)
    say(
      `  ${l.code.padEnd(w)}  ${l.name}  ${dim(l.rtl ? "right to left" : "left to right")}${l.code === SOURCE_LANGUAGE ? dim("  (source and fallback)") : ""}`,
    );
  say();
  const errors = problems.filter((p) => p.level === "error");
  if (!problems.length) {
    say(green(`  ${languages.length} language${languages.length === 1 ? "" : "s"}, the list, the locale files and ${APP_JSON} agree.`));
  } else {
    print(problems);
  }
  return errors.length ? 1 : 0;
}

function add(code, values) {
  if (!code) fail(`Which language? Usage: npm run lang -- add <code>`, 2);
  if (!CODE_RE.test(code))
    fail(`"${code}" is not a language code: use 2 or 3 lowercase letters (fr, es, ckb). A regional variant such as pt-BR uses the plain code, pt.`, 2);

  const text = readSource();
  const current = parseLanguages(text);
  if (!current) fail(`Could not read the LANGUAGES list in ${LANGUAGES_FILE}.`);
  if (current.some((l) => l.code === code)) fail(`"${code}" is already in the list.`);

  const name = values.name ?? defaultName(code);
  if (!name)
    fail(`Node does not know a name for "${code}". Pass it: npm run lang -- add ${code} --name "<the language, written in itself>"`, 2);
  if (values.rtl && values.ltr) fail("Pass --rtl or --ltr, not both.", 2);
  const rtl = values.rtl ? true : values.ltr ? false : RTL_CODES.has(code);

  const target = localeFile(code);
  const reused = has(target);
  if (!reused) {
    const source = localeFile(SOURCE_LANGUAGE);
    if (!has(source)) fail(`${source} not found: it is copied to start the new language.`);
    fs.copyFileSync(abs(source), abs(target));
  }
  fs.writeFileSync(abs(LANGUAGES_FILE), addToSource(text, { code, name, rtl }));
  const codes = [...current.map((l) => l.code), code];
  fs.writeFileSync(abs(APP_JSON), syncAppJson(readAppJson(), codes));

  say(`${green("[lang]")} added ${bold(code)} (${name}, ${rtl ? "right to left" : "left to right"})`);
  say(`       ${LANGUAGES_FILE}  entry added`);
  say(`       ${APP_JSON}  supportedLocales: ${codes.join(", ")}`);
  say(`       ${target}  ${reused ? "already existed, kept as it is" : "created as a copy of en.json"}`);
  say();
  say("Next:");
  if (!reused) say(`  1. Translate the values in ${target} (keep the keys and the {{placeholders}}).`);
  say(`  ${reused ? 1 : 2}. Rebuild the native app: supportedLocales is native config.`);
  return list();
}

function remove(code, values) {
  if (!code) fail(`Which language? Usage: npm run lang -- remove <code>`, 2);
  if (code === SOURCE_LANGUAGE)
    fail(`"${SOURCE_LANGUAGE}" is the source language and the fallback: it types every key and cannot be removed.`);

  const text = readSource();
  const current = parseLanguages(text);
  if (!current) fail(`Could not read the LANGUAGES list in ${LANGUAGES_FILE}.`);
  if (!current.some((l) => l.code === code)) fail(`"${code}" is not in the list.`);

  fs.writeFileSync(abs(LANGUAGES_FILE), removeFromSource(text, code));
  const codes = current.map((l) => l.code).filter((c) => c !== code);
  fs.writeFileSync(abs(APP_JSON), syncAppJson(readAppJson(), codes));

  const file = localeFile(code);
  let deleted = false;
  if (!values["keep-file"] && has(file)) {
    fs.rmSync(abs(file));
    deleted = true;
  }
  say(`${green("[lang]")} removed ${bold(code)}`);
  say(`       ${LANGUAGES_FILE}  entry removed`);
  say(`       ${APP_JSON}  supportedLocales: ${codes.join(", ")}`);
  say(`       ${file}  ${deleted ? "deleted" : "kept"}`);
  say();
  say("Next: rebuild the native app: supportedLocales is native config.");
  return list();
}

export default async function main(argv) {
  const { values, positionals } = parse(argv, {
    options: {
      name: { type: "string" },
      rtl: { type: "boolean" },
      ltr: { type: "boolean" },
      "keep-file": { type: "boolean" },
    },
    allowPositionals: true,
    usage: USAGE,
    fail,
  });
  const [sub = "list", code] = positionals;
  if (!SUBCOMMANDS.includes(sub))
    fail(`Unknown subcommand "${sub}". Use one of: ${SUBCOMMANDS.join(", ")}.`, 2);
  if (positionals.length > 2) fail(`Too many arguments.\n\nUsage: ${USAGE}`, 2);

  if (sub === "list") return list();
  if (sub === "add") return add(code, values);
  return remove(code, values);
}
