/**
 * scripts/lib/inlineText.mjs
 * Turns translated text back into plain text: every `t("group.key")` and
 * `i18n.t("group.key")` in the project's source becomes the English string of
 * that key, `useTranslation()` and its import go away, and a `t` that was in a
 * hook's dependency list is dropped from it.
 *
 *   inlineTranslations(plan, { messages, what })
 *
 * The files are read with the project's own TypeScript compiler, so every
 * call is found and replaced exactly, in JSX (child or attribute), in plain
 * code and in template strings. Nothing is guessed: a call this cannot convert
 * (a key built at run time, a plural, a missing key, a `t` that is passed
 * around) stops the run with the file and line, before anything is written.
 *
 * A value passed to `t("key", { name })` fills the `{{name}}` of the text, and
 * becomes a template string: `Page ${page} of ${total}`.
 */
import { createRequire } from "node:module";
import { PlanError } from "./plan.mjs";
import { abs } from "./paths.mjs";

let tsModule = null;

/** The project's own TypeScript (a dev dependency of every project). */
function loadTypeScript() {
  if (tsModule) return tsModule;
  try {
    tsModule = createRequire(abs("package.json"))("typescript");
  } catch {
    throw new PlanError(
      "TypeScript is not installed, and removing the languages needs it to read the code. Run npm install first.",
    );
  }
  return tsModule;
}

/** Flattens {a: {b: "text"}} to {"a.b": "text"}. */
export function flattenMessages(tree, prefix = "", out = {}) {
  for (const [key, value] of Object.entries(tree)) {
    if (value && typeof value === "object")
      flattenMessages(value, `${prefix}${key}.`, out);
    else out[`${prefix}${key}`] = String(value);
  }
  return out;
}

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
const UNSUPPORTED_OPTIONS = new Set([
  "count",
  "context",
  "defaultValue",
  "ns",
  "lng",
  "returnObjects",
  "replace",
]);
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

/** Text that can sit in JSX as it is: no braces, tags, entities, quotes. */
const SAFE_CHILD = /^[^\s{}<>&"'`\\]([^{}<>&"'`\\\r\n]*[^\s{}<>&"'`\\])?$/;
/** Text that can sit in a JSX attribute's quotes. */
const SAFE_ATTRIBUTE = /^[^"&\\\r\n]*$/;

const literal = (text) => JSON.stringify(text);

function templateLiteral(parts) {
  const body = parts
    .map((part) =>
      part.expr !== undefined
        ? `\${${part.expr}}`
        : part.text
            .replace(/\\/g, "\\\\")
            .replace(/`/g, "\\`")
            .replace(/\$\{/g, "\\${"),
    )
    .join("");
  return `\`${body}\``;
}

/** Splits a message on its {{placeholders}}: [{ text } | { name }]. */
function splitMessage(message) {
  const parts = [];
  let last = 0;
  for (const m of message.matchAll(PLACEHOLDER)) {
    if (m.index > last) parts.push({ text: message.slice(last, m.index) });
    parts.push({ name: m[1] });
    last = m.index + m[0].length;
  }
  if (last < message.length) parts.push({ text: message.slice(last) });
  return parts;
}

/**
 * Converts one file. Returns the new text, or null when it uses no
 * translation. Throws PlanError with `file:line` for anything it cannot do.
 */
export function inlineFile(ts, file, text, messages) {
  if (!/useTranslation|@\/lib\/i18n|i18next/.test(text)) return null;

  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  const stop = (node, why) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    throw new PlanError(`${file}:${line + 1}  ${why}`);
  };

  const edits = [];
  const edit = (start, end, replacement) =>
    edits.push({ start, end, text: replacement });

  /** The range of a whole statement or import, with its line when alone. */
  const wholeLine = (node) => {
    let start = node.getStart(sf);
    let end = node.getEnd();
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const after = /^[ \t]*\r?\n/.exec(text.slice(end));
    if (/^[ \t]*$/.test(text.slice(lineStart, start)) && after) {
      start = lineStart;
      end += after[0].length;
    }
    return [start, end];
  };

  // ─── Imports ────────────────────────────────────────────────
  let i18nName = null;
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    const spec = stmt.moduleSpecifier.text;
    if (spec === "react-i18next") {
      const names = stmt.importClause?.namedBindings;
      const only =
        names &&
        ts.isNamedImports(names) &&
        names.elements.every((e) => e.name.text === "useTranslation");
      if (!only || stmt.importClause.name)
        stop(stmt, "imports something from react-i18next besides useTranslation.");
      edit(...wholeLine(stmt), "");
    } else if (spec === "@/lib/i18n") {
      const clause = stmt.importClause;
      if (!clause?.name || clause.namedBindings)
        stop(
          stmt,
          "imports more than the default i18n instance from @/lib/i18n.",
        );
      i18nName = clause.name.text;
      edit(...wholeLine(stmt), "");
    } else if (spec === "i18next") {
      stop(stmt, "imports from i18next, which this cannot convert.");
    }
  }

  // ─── The `t` of each useTranslation() ────────────────────────
  const scopes = [];
  const findDeclarations = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      ts.isIdentifier(node.initializer.expression) &&
      node.initializer.expression.text === "useTranslation"
    ) {
      const name = node.name;
      const ok =
        ts.isObjectBindingPattern(name) &&
        name.elements.length === 1 &&
        !name.elements[0].propertyName &&
        name.elements[0].name.getText(sf) === "t";
      if (!ok) stop(node, "useTranslation() is used for more than { t }.");
      const list = node.parent;
      const statement = list.parent;
      if (
        !ts.isVariableStatement(statement) ||
        list.declarations.length !== 1
      )
        stop(node, "useTranslation() is declared with other variables.");
      edit(...wholeLine(statement), "");
      scopes.push(statement.parent);
    }
    ts.forEachChild(node, findDeclarations);
  };
  findDeclarations(sf);

  const handled = new Set();
  const isHook = (call) => {
    const callee = call.expression;
    const name = ts.isIdentifier(callee)
      ? callee.text
      : ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : "";
    return /^use[A-Z]/.test(name);
  };

  /** Converts one translation call. */
  const convert = (call) => {
    if (handled.has(call)) return;
    handled.add(call);
    const [keyNode, options] = call.arguments;
    if (
      !keyNode ||
      !(ts.isStringLiteral(keyNode) || ts.isNoSubstitutionTemplateLiteral(keyNode))
    )
      stop(call, "the key is not a plain string, so it cannot be looked up.");
    const key = keyNode.text;
    const message = messages[key];
    if (message === undefined) {
      const plural = Object.keys(messages).some(
        (k) => k.replace(PLURAL_SUFFIX, "") === key && PLURAL_SUFFIX.test(k),
      );
      stop(
        call,
        plural
          ? `"${key}" is a plural, which this cannot convert.`
          : `"${key}" is not in en.json.`,
      );
    }
    if (/\{\{-|\$t\(|,\s*\w+\s*\}\}/.test(message))
      stop(call, `"${key}" uses i18next formatting, which this cannot convert.`);

    const parts = splitMessage(message);
    const names = parts.filter((p) => p.name).map((p) => p.name);
    const values = new Map();
    if (options) {
      if (!ts.isObjectLiteralExpression(options) || call.arguments.length > 2)
        stop(call, "the options are not an object written in place.");
      for (const prop of options.properties) {
        if (ts.isShorthandPropertyAssignment(prop))
          values.set(prop.name.text, prop.name.text);
        else if (
          ts.isPropertyAssignment(prop) &&
          (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))
        )
          values.set(prop.name.text, prop.initializer.getText(sf));
        else stop(prop, "an option that cannot be read.");
      }
      for (const name of values.keys())
        if (UNSUPPORTED_OPTIONS.has(name))
          stop(call, `the "${name}" option is not supported.`);
    }
    for (const name of names)
      if (!values.has(name))
        stop(call, `"${key}" needs a value for {{${name}}}.`);
    if (/\bt\(|i18n\.t\(/.test([...values.values()].join(" ")))
      stop(call, "a translation inside another translation's values.");

    const dynamic = names.length > 0;
    const output = dynamic
      ? templateLiteral(
          parts.map((p) =>
            p.name ? { expr: values.get(p.name) } : { text: p.text },
          ),
        )
      : literal(message);

    const parent = call.parent;
    if (ts.isJsxExpression(parent) && parent.expression === call) {
      const owner = parent.parent;
      if (ts.isJsxAttribute(owner) && !dynamic && SAFE_ATTRIBUTE.test(message)) {
        edit(parent.getStart(sf), parent.getEnd(), `"${message}"`);
        return;
      }
      if (ts.isJsxElement(owner) || ts.isJsxFragment(owner)) {
        const children = owner.children;
        const at = children.indexOf(parent);
        const touchesText = [children[at - 1], children[at + 1]].some(
          (c) => c && ts.isJsxText(c) && c.text.trim() !== "",
        );
        if (!dynamic && !touchesText && SAFE_CHILD.test(message)) {
          edit(parent.getStart(sf), parent.getEnd(), message);
          return;
        }
      }
    }
    edit(call.getStart(sf), call.getEnd(), output);
  };

  /** Walks one scope, treating `t` and `i18n.t` as the translator. */
  const walk = (node, translator) => {
    if (translator && ts.isFunctionLike(node)) {
      const shadows = node.parameters?.some(
        (p) => ts.isIdentifier(p.name) && p.name.text === "t",
      );
      if (shadows) return;
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const viaT = translator && ts.isIdentifier(callee) && callee.text === "t";
      const viaI18n =
        i18nName &&
        ts.isPropertyAccessExpression(callee) &&
        ts.isIdentifier(callee.expression) &&
        callee.expression.text === i18nName &&
        callee.name.text === "t";
      if (viaT || viaI18n) {
        convert(node);
        return;
      }
    }
    if (
      translator &&
      ts.isIdentifier(node) &&
      node.text === "t" &&
      !isNameOnly(node)
    ) {
      const array = node.parent;
      const hook = array.parent;
      if (
        ts.isArrayLiteralExpression(array) &&
        ts.isCallExpression(hook) &&
        isHook(hook) &&
        hook.arguments[hook.arguments.length - 1] === array
      ) {
        const items = array.elements;
        const i = items.indexOf(node);
        if (items.length === 1) edit(node.getStart(sf), node.getEnd(), "");
        else if (i < items.length - 1)
          edit(node.getStart(sf), items[i + 1].getStart(sf), "");
        else edit(items[i - 1].getEnd(), node.getEnd(), "");
        return;
      }
      stop(node, "`t` is used here in a way this cannot convert.");
    }
    ts.forEachChild(node, (child) => walk(child, translator));
  };

  /** True for `x.t`, `{ t: 1 }` and the like, which are not the translator. */
  function isNameOnly(node) {
    const p = node.parent;
    return (
      (ts.isPropertyAccessExpression(p) && p.name === node) ||
      (ts.isPropertyAssignment(p) && p.name === node) ||
      (ts.isBindingElement(p) && p.name === node)
    );
  }

  for (const scope of scopes) walk(scope, true);
  if (i18nName) walk(sf, false);

  if (edits.length === 0) return null;

  edits.sort((a, b) => b.start - a.start);
  for (let i = 1; i < edits.length; i++)
    if (edits[i].end > edits[i - 1].start)
      stop(sf, "two changes would overlap.");
  let out = text;
  for (const e of edits)
    out = out.slice(0, e.start) + e.text + out.slice(e.end);

  // Nothing of the translation layer may be left.
  const left = /\buseTranslation\b|react-i18next|@\/lib\/i18n|\bi18n\b/.exec(
    out.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""),
  );
  if (left)
    throw new PlanError(
      `${file}  still mentions "${left[0]}" after the conversion.`,
    );
  return out;
}

/**
 * Converts every source file of the plan. `messages` is the flat English
 * text. Files are changed in the plan, so the preview shows them.
 */
export function inlineTranslations(plan, messages) {
  const ts = loadTypeScript();
  let files = 0;
  let calls = 0;
  for (const [p, content] of [...plan.state]) {
    if (
      typeof content !== "string" ||
      !/\.tsx?$/.test(p) ||
      p.startsWith("scripts/") ||
      p.endsWith(".d.ts")
    )
      continue;
    const out = inlineFile(ts, p, content, messages);
    if (out === null || out === content) continue;
    plan.write(p, out);
    files++;
    calls += (content.match(/\bt\(|i18n\.t\(/g) ?? []).length;
  }
  plan.notes.push(
    `Translations: ${calls} text(s) in ${files} file(s) now written in English in place.`,
  );
}
