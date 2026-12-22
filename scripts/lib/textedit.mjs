/**
 * scripts/lib/textedit.mjs
 * Small, exact text edits that keep the file's own formatting: removing a
 * property or an array item from JSON text, and a section from a Markdown
 * file. Each returns the new text, or null when there was nothing to remove.
 */

/** Removes a one-line `"key": value,` property. Fixes a trailing comma. */
export function removeJsonProperty(text, key) {
  const re = new RegExp(
    `^[ \\t]*"${escape(key)}"[ \\t]*:[^\\r\\n]*\\r?\\n`,
    "m",
  );
  const m = re.exec(text);
  if (!m) return null;
  const before = text.slice(0, m.index);
  const after = text.slice(m.index + m[0].length);
  const hadComma = /,[ \t]*\r?\n$/.test(m[0]);
  if (!hadComma && /^\s*[}\]]/.test(after))
    return before.replace(/,(\s*)$/, "$1") + after;
  return before + after;
}

/**
 * Removes the item of a top-level JSON array property whose first string is
 * `name` (`"name"` or `["name", {...}]`). Used for the plugins in app.json.
 */
export function removeJsonArrayItem(text, arrayKey, name) {
  const keyAt = text.indexOf(`"${arrayKey}"`);
  if (keyAt === -1) return null;
  const open = text.indexOf("[", keyAt);
  if (open === -1) return null;

  const items = [];
  let depth = 0;
  let inString = false;
  let start = -1;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') {
      inString = true;
      if (depth === 1 && start === -1) start = i;
    } else if (c === "[" || c === "{") {
      if (depth === 1 && start === -1) start = i;
      depth++;
    } else if (c === "]" || c === "}") {
      depth--;
      if (depth === 0) {
        if (start !== -1) items.push([start, i]);
        break;
      }
    } else if (c === "," && depth === 1) {
      if (start !== -1) items.push([start, i]);
      start = -1;
    }
  }

  const index = items.findIndex(([a, b]) => {
    const item = text.slice(a, b).trimStart();
    return (
      item.startsWith(`"${name}"`) ||
      new RegExp(`^\\[\\s*"${escape(name)}"`).test(item)
    );
  });
  if (index === -1) return null;

  let [a, b] = items[index];
  while (b > a && /\s/.test(text[b - 1])) b--;
  const lineStart = text.lastIndexOf("\n", a - 1) + 1;
  const from = /^[ \t]*$/.test(text.slice(lineStart, a)) ? lineStart : a;
  let to = b;
  if (text[to] === ",") {
    to++;
    const nl = /^[ \t]*\r?\n/.exec(text.slice(to));
    if (nl) to += nl[0].length;
    return text.slice(0, from) + text.slice(to);
  }
  // The last item: drop the comma that came before it instead.
  const before = text.slice(0, from).replace(/,(\s*)$/, "$1");
  const nl = /^[ \t]*\r?\n/.exec(text.slice(to));
  return before + text.slice(nl ? to + nl[0].length : to);
}

const FENCE = /^\s*(```|~~~)/;

/**
 * Removes a Markdown section: the heading whose text matches `heading` (a
 * string or RegExp, tested against the heading text) at `level`, up to the
 * next heading of the same or a higher level. Headings in code blocks are
 * ignored.
 */
export function removeMarkdownSection(text, heading, level) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const test = (s) =>
    heading instanceof RegExp ? heading.test(s) : s === heading;
  let fenced = false;
  let from = -1;
  let to = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) fenced = !fenced;
    if (fenced) continue;
    const m = /^(#{1,6})\s+(.*?)\s*$/.exec(lines[i]);
    if (!m) continue;
    if (from === -1) {
      if (m[1].length === level && test(m[2])) from = i;
    } else if (m[1].length <= level) {
      to = i;
      break;
    }
  }
  if (from === -1) return null;
  const kept = [...lines.slice(0, from), ...lines.slice(to)];
  if (to === lines.length) {
    while (kept.length && kept[kept.length - 1].trim() === "") kept.pop();
    kept.push("");
  }
  return kept.join(eol);
}

/** Removes every line matching `re`. Returns null when none did. */
export function removeMatchingLines(text, re) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const kept = lines.filter((l) => !re.test(l));
  return kept.length === lines.length ? null : kept.join(eol);
}

function escape(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
