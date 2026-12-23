/**
 * scripts/commands/configure/index.mjs
 * The `configure` command. Turns the template into your starting point: it
 * removes the example app, then asks which of the
 * optional features you want to keep and removes the rest, with their files,
 * packages, settings, variables and documentation.
 *
 *   npm run configure                              checklist, preview, apply
 *   npm run configure -- --remove social,analytics --yes
 *   npm run configure -- --dry-run                 preview only
 *
 * Every change is planned in memory first (scripts/lib/plan.mjs), so the
 * preview is exactly what is written, and an edit that no longer matches
 * stops the run before anything changes. It needs a clean git tree, so
 * `git restore . && git clean -fd` undoes it.
 */
import { spawnSync } from "node:child_process";
import { parse } from "../../lib/args.mjs";
import { Plan, PlanError, applyPlan, printPlan } from "../../lib/plan.mjs";
import { listTree } from "../../lib/tree.mjs";
import { runTsc, tscInsight } from "../../lib/typecheck.mjs";
import { createFail, say } from "../../lib/ui.mjs";
import {
  confirmPlan,
  dropStaleRoutes,
  hasExample,
  requireCleanGit,
  staleExampleMentions,
  stripExample,
} from "../../lib/example.mjs";
import { FEATURES } from "./features.mjs";
import { checklist } from "./prompt.mjs";

const fail = createFail("configure");
const USAGE = "npm run configure -- [options]";

export const help = `Usage: ${USAGE}

Removes the example app, then removes the optional features you do not want.
Without --remove it shows a checklist (everything starts ticked); unticked
features are removed.

Features: ${FEATURES.map((f) => f.id).join(", ")}

Options:
  --remove <ids>   remove these features, comma separated; no checklist
  --dry-run        show the plan and stop; nothing is changed
  --yes            skip the confirmation prompt (keeps every feature unless
                   --remove is given)
  --skip-tsc       skip the type-checks (before and after)
  --skip-install   do not run npm install after removing packages

It never runs on a dirty working tree or outside a git repository, so
everything it does can be undone: git restore . && git clean -fd`;

async function chooseRemovals(values) {
  if (values.remove !== undefined) {
    const ids = values.remove
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const known = FEATURES.map((f) => f.id);
    const unknown = ids.filter((id) => !known.includes(id));
    if (unknown.length)
      fail(
        `Unknown feature: ${unknown.join(", ")}. The features are: ${known.join(", ")}.`,
        2,
      );
    return ids;
  }
  if (values.yes) return [];
  if (!process.stdin.isTTY)
    fail(
      "No terminal for the checklist. Pass --remove <ids> (and --yes), or run it in a terminal.",
    );
  const kept = await checklist("Which features do you want to keep?", FEATURES);
  return FEATURES.map((f) => f.id).filter((id) => !kept.includes(id));
}

/** Lines in the project's text files that still mention a removed feature. */
function leftovers(removed) {
  const found = [];
  for (const [p, content] of listTree()) {
    if (
      typeof content !== "string" ||
      p.startsWith("scripts/") ||
      p === "api/schema.d.ts" ||
      p === "package-lock.json"
    )
      continue;
    const lines = content.split(/\r?\n/);
    for (const feature of removed) {
      lines.forEach((line, i) => {
        if (!/configure/.test(line) && feature.leftover.test(line))
          found.push(
            `${p}:${i + 1}  (${feature.label})  ${line.trim().slice(0, 90)}`,
          );
      });
    }
  }
  return found;
}

export default async function main(argv) {
  const { values } = parse(argv, {
    options: {
      remove: { type: "string" },
      "dry-run": { type: "boolean" },
      yes: { type: "boolean" },
      "skip-tsc": { type: "boolean" },
      "skip-install": { type: "boolean" },
    },
    usage: USAGE,
    fail,
  });

  requireCleanGit(fail, "the change");

  const example = hasExample();
  say(
    example
      ? "The example app will be removed."
      : "The example app is already gone: only the features are configured.",
  );
  const ids = await chooseRemovals(values);
  const removed = FEATURES.filter((f) => ids.includes(f.id));
  if (!example && removed.length === 0)
    fail("Nothing to do: the example is gone and every feature is kept.");

  // Plan.
  const plan = new Plan(listTree());
  let strip = null;
  try {
    if (example) strip = stripExample(plan);
    // Recipes marked `last` rewrite text the others still patch, so they go last.
    for (const feature of [...removed].sort((a, b) => !!a.last - !!b.last))
      feature.remove(plan);
    plan.finish();
  } catch (e) {
    if (e instanceof PlanError) fail(`${e.message}\n\nNothing was changed.`);
    throw e;
  }

  say("\nConfigure plan");
  say("==============");
  say(
    `Keep:   ${
      FEATURES.filter((f) => !ids.includes(f.id))
        .map((f) => f.label)
        .join(", ") || "none of the optional features"
    }`,
  );
  say(
    `Remove: ${removed.map((f) => f.label).join(", ") || "no optional features"}${example ? ", the example app" : ""}`,
  );
  printPlan(plan);
  if (strip) {
    say("\nKept resources (still imported):");
    for (const [p, by] of strip.keptResources)
      say(`  = ${p}   <- ${by.join(", ") || "?"}`);
    if (strip.unusedResources.length) {
      say("Removed as unused:");
      for (const p of strip.unusedResources) say(`  - ${p}`);
    }
  }
  if (plan.warnings.length) {
    say("\nWarnings:");
    for (const w of plan.warnings) say(`  ! ${w}`);
  }
  if (plan.manual.length) {
    say("\nCould not edit (do these by hand):");
    for (const m of plan.manual) say(`  ? ${m}`);
  }

  if (values["dry-run"]) {
    say("\nDry run: nothing was changed.");
    return 0;
  }

  await confirmPlan(fail, values);

  let baseline = null;
  if (!values["skip-tsc"]) {
    say("\nType-checking before the change...");
    baseline = runTsc();
    tscInsight(baseline, "before");
  }

  say("\nApplying...");
  applyPlan(plan);
  dropStaleRoutes();
  for (const step of plan.post) {
    try {
      step.run();
      say(`Done: ${step.label}.`);
    } catch {
      say(`Could not run: ${step.label}. Run it yourself: ${step.hint}`);
    }
  }

  // The packages are gone from package.json: install updates node_modules and
  // the lockfile to match, so the type-check below sees what the app will have.
  let installFailed = false;
  if (plan.removedPackages.length && !values["skip-install"]) {
    say("\nRunning npm install...");
    const install = spawnSync("npm", ["install"], {
      cwd: process.cwd(),
      stdio: "inherit",
      shell: true,
    });
    installFailed = install.status !== 0;
    say(
      installFailed
        ? "npm install failed. Run it yourself when you are online."
        : "npm install done: package-lock.json and node_modules match package.json.",
    );
  }

  let after = null;
  if (!values["skip-tsc"]) {
    say("\nType-checking after the change...");
    after = runTsc();
    tscInsight(after, "after");
    if (baseline && !baseline.ok && !after.ok)
      say(`  (${baseline.errors.length} error(s) were already there before.)`);
  }

  const left = leftovers(removed);
  if (left.length) {
    say("\nStill mention something that was removed (update by hand):");
    for (const l of left.slice(0, 25)) say(`  ${l}`);
    if (left.length > 25) say(`  ...and ${left.length - 25} more`);
  }
  const stale = example ? staleExampleMentions() : [];
  if (stale.length) {
    say("\nStill mention the removed example folders (update by hand):");
    for (const p of stale) say(`  ${p}`);
  }

  say("\nDone. Next:");
  let n = 1;
  if (plan.removedPackages.length && (installFailed || values["skip-install"]))
    say(
      `  ${n++}. npm install   (updates package-lock.json after removing ${plan.removedPackages.length} package(s))`,
    );
  say(
    `  ${n++}. npx expo start -c   (rebuilds the typed routes and clears the cache)`,
  );
  if (plan.removedPackages.length || removed.length)
    say(
      `  ${n++}. Rebuild the native app: npx expo prebuild --clean, then npx expo run:android or run:ios`,
    );
  say(`  ${n++}. Review with git status and git diff, then commit.`);
  say("  Undo everything: git restore . && git clean -fd");
  return installFailed || (after && !after.ok) ? 2 : 0;
}
