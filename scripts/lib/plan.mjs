/**
 * scripts/lib/plan.mjs
 * The plan engine shared by strip-example and configure.
 *
 * A Plan holds every project file in memory. Commands change the plan (write,
 * remove, patch...), the plan records what was created, modified and deleted,
 * and only applyPlan() touches the disk. So the preview shown to the user is
 * exactly what will be written, and a patch that no longer matches stops the
 * whole run before anything is changed.
 *
 *   const plan = new Plan(listTree());
 *   plan.removeTree("analytics");
 *   plan.patch("app/_layout.tsx", [{ find: "...", replace: "" }], "analytics");
 *   plan.dropPackages(["posthog-react-native"]);
 *   plan.finish();            // removes packages nothing imports any more
 *   applyPlan(plan);
 */
import fs from "node:fs";
import path from "node:path";
import { importedPackages } from "./imports.mjs";
import { abs } from "./paths.mjs";
import {
  removeJsonArrayItem,
  removeJsonProperty,
  removeMarkdownSection,
  removeMatchingLines,
} from "./textedit.mjs";
import { say } from "./ui.mjs";

/** A recipe edit that no longer matches the file. Stops the run. */
export class PlanError extends Error {}

const snippet = (find) =>
  String(find instanceof RegExp ? find : find)
    .split("\n")
    .slice(0, 3)
    .join("\n")
    .slice(0, 200);

function countMatches(text, find) {
  if (typeof find === "string") return text.split(find).length - 1;
  const flags = find.flags.includes("g") ? find.flags : `${find.flags}g`;
  return [...text.matchAll(new RegExp(find.source, flags))].length;
}

export class Plan {
  constructor(files) {
    this.state = new Map(files);
    this.created = new Map();
    this.modified = new Map();
    this.deleted = new Set();
    this.deletedDirs = new Set();
    this.moved = [];
    this.warnings = [];
    /** Things the command could not do and the person must do by hand. */
    this.manual = [];
    this.packageCandidates = new Set();
    this.removedPackages = [];
    this.keptPackages = [];
    this.notes = [];
    /** Steps to run after the files are written: { label, hint, run }. */
    this.post = [];
  }

  has(p) {
    return this.state.has(p);
  }

  read(p) {
    const c = this.state.get(p);
    return typeof c === "string" ? c : undefined;
  }

  write(p, content) {
    if (!this.state.has(p)) this.created.set(p, content);
    else if (!this.created.has(p)) this.modified.set(p, content);
    else this.created.set(p, content);
    this.state.set(p, content);
  }

  remove(p) {
    this.deleted.add(p);
    this.state.delete(p);
    this.modified.delete(p);
    this.created.delete(p);
  }

  /** Removes a folder and everything in it. */
  removeTree(dir) {
    this.deletedDirs.add(dir);
    for (const p of [...this.state.keys()])
      if (p.startsWith(`${dir}/`)) this.remove(p);
  }

  /**
   * Exact edits to one file. Each `find` is a string (exact text) or a RegExp
   * and must match exactly once, or the plan fails: an edit never guesses.
   * Line breaks follow the file (LF or CRLF).
   */
  patch(p, edits, what) {
    const src = this.read(p);
    if (src === undefined)
      throw new PlanError(
        `${what}: ${p} was not found, so it cannot be edited.`,
      );
    // Edits are written with "\n". A file with CRLF is edited as LF and
    // written back with CRLF.
    const crlf = src.includes("\r\n");
    let out = crlf ? src.replace(/\r\n/g, "\n") : src;
    for (const edit of edits) {
      const n = countMatches(out, edit.find);
      if (n !== 1)
        throw new PlanError(
          `${what}: expected exactly one match in ${p}, found ${n}. The file no longer looks like the template. Looking for:\n${snippet(edit.find)}`,
        );
      const replacement = edit.replace ?? "";
      out = out.replace(edit.find, () => replacement);
    }
    if (crlf) out = out.replace(/\n/g, "\r\n");
    if (out !== src) this.write(p, out);
  }

  /** Edits a JSON file the tool wrote itself (locale files). */
  json(p, change, what) {
    const src = this.read(p);
    if (src === undefined) throw new PlanError(`${what}: ${p} was not found.`);
    const data = JSON.parse(src);
    change(data);
    const out = `${JSON.stringify(data, null, 2)}\n`;
    if (out !== src) this.write(p, out);
  }

  // ─── Documentation edits: a miss is listed, never fatal ───────
  docEdit(p, change, what) {
    const src = this.read(p);
    if (src === undefined) {
      this.manual.push(`${p}: not found (${what}).`);
      return;
    }
    const out = change(src);
    if (out === null) this.manual.push(`${p}: ${what} was not found.`);
    else if (out !== src) this.write(p, out);
  }

  /** Removes a Markdown section by its heading text. */
  docSection(p, heading, level) {
    this.docEdit(
      p,
      (src) => removeMarkdownSection(src, heading, level),
      `the section "${heading}"`,
    );
  }

  /** Removes every line matching `re` (table rows, bullets). */
  docLines(p, re, what) {
    this.docEdit(p, (src) => removeMatchingLines(src, re), what);
  }

  /** Replaces text that appears once. */
  docReplace(p, find, replace, what = `"${find}"`) {
    this.docEdit(
      p,
      (src) => {
        const eol = src.includes("\r\n") ? "\r\n" : "\n";
        const from = find.replace(/\n/g, eol);
        const to = replace.replace(/\n/g, eol);
        return src.includes(from) ? src.replace(from, () => to) : null;
      },
      what,
    );
  }

  // ─── Packages ─────────────────────────────────────────────────
  /** Marks packages for removal. finish() drops those nothing imports. */
  dropPackages(names) {
    for (const n of names) this.packageCandidates.add(n);
  }

  /** Removes the packages (and their app.json plugins) no remaining file uses. */
  finish() {
    const pkgText = this.read("package.json");
    if (pkgText === undefined || this.packageCandidates.size === 0) return;
    const pkg = JSON.parse(pkgText);
    const installed = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ]);
    const used = importedPackages(this.state);
    for (const name of [...this.packageCandidates].sort()) {
      if (!installed.has(name)) continue;
      if (used.has(name)) {
        this.keptPackages.push([name, [...used.get(name)].slice(0, 3)]);
        continue;
      }
      let text = this.read("package.json");
      const next = removeJsonProperty(text, name);
      if (next === null) {
        this.manual.push(`package.json: remove "${name}" by hand.`);
        continue;
      }
      this.write("package.json", next);
      this.removedPackages.push(name);
      const config = this.read("app.json");
      if (config !== undefined) {
        const cut = removeJsonArrayItem(config, "plugins", name);
        if (cut !== null) {
          this.write("app.json", cut);
          this.notes.push(`app.json: removed the ${name} plugin.`);
        }
      }
    }
    this.packageCandidates.clear();
  }
}

/** Writes the plan to disk: deletions first, then new and changed files. */
export function applyPlan(plan) {
  for (const d of plan.deletedDirs)
    fs.rmSync(abs(d), { recursive: true, force: true });
  for (const p of plan.deleted) fs.rmSync(abs(p), { force: true });
  for (const p of [...plan.deleted, ...plan.deletedDirs]) {
    let dir = path.posix.dirname(p);
    while (dir && dir !== ".") {
      const full = abs(dir);
      if (fs.existsSync(full) && fs.readdirSync(full).length === 0)
        fs.rmdirSync(full);
      else break;
      dir = path.posix.dirname(dir);
    }
  }
  for (const [p, content] of [...plan.created, ...plan.modified]) {
    fs.mkdirSync(path.dirname(abs(p)), { recursive: true });
    fs.writeFileSync(abs(p), content);
  }
}

/** Prints what the plan will do. */
export function printPlan(plan) {
  const dirs = [...plan.deletedDirs].sort();
  const inDir = (p) => dirs.some((d) => p.startsWith(`${d}/`));
  const loose = [...plan.deleted].filter((p) => !inDir(p)).sort();
  const count = plan.deleted.size;

  say(`\nDelete (${count} files):`);
  for (const d of dirs) {
    const n = [...plan.deleted].filter((p) => p.startsWith(`${d}/`)).length;
    say(`  - ${d}/   (${n} files)`);
  }
  for (const p of loose) say(`  - ${p}`);

  say(`\nCreate (${plan.created.size}):`);
  for (const p of [...plan.created.keys()].sort()) {
    const from = plan.moved.find(([, to]) => to === p);
    say(`  + ${p}${from ? `   (from ${from[0]})` : ""}`);
  }

  say(`\nModify (${plan.modified.size}):`);
  for (const p of [...plan.modified.keys()].sort()) say(`  ~ ${p}`);

  if (plan.removedPackages.length) {
    say("\nRemove packages (nothing imports them any more):");
    for (const n of plan.removedPackages) say(`  - ${n}`);
  }
  if (plan.keptPackages.length) {
    say("\nKept packages (still imported):");
    for (const [n, by] of plan.keptPackages)
      say(`  = ${n}   <- ${by.join(", ")}`);
  }
  for (const n of plan.notes) say(`  ${n}`);
}
