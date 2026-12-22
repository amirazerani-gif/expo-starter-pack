/**
 * scripts/commands/strip-example.mjs
 * The `strip-example` command. Reduces the template to a minimal app: removes
 * the example guide and the demo dashboard, keeps the UI kit, navigation
 * shell, auth and data layer.
 *
 *   npm run strip-example                preview, ask, strip, type-check
 *   npm run strip-example -- --dry-run   preview only, changes nothing
 *
 * It never runs on a dirty working tree or outside a git repository: commit
 * or stash first, so everything it does can be undone.
 *
 * What it does:
 *   deletes   screens/dev, components/dev, components/skeleton/dev, lib/constants/dev,
 *             app/(dashboard)/dev, app/(tabs)/data.tsx, and every resource
 *             in hooks/resources that nothing imports any more
 *   removes   the "dev" key from every locale file in i18n/locales
 *   creates   a Hello world Home screen and a Hello dashboard screen
 *   rewrites  the Data tab out of app/(tabs)/_layout.tsx, and the
 *             /(dashboard)/dev group name to /(dashboard)/user everywhere
 *
 * The plan is computed in memory first, so the preview is exactly what will
 * be written. Undo with: git restore . && git clean -fd
 */
import fs from "node:fs";
import readline from "node:readline/promises";
import { parse } from "../lib/args.mjs";
import { reachability } from "../lib/imports.mjs";
import { abs } from "../lib/paths.mjs";
import { Plan, applyPlan, printPlan } from "../lib/plan.mjs";
import { git } from "../lib/shell.mjs";
import { CODE_EXT, listTree } from "../lib/tree.mjs";
import { runTsc, tscInsight } from "../lib/typecheck.mjs";
import { createFail, say } from "../lib/ui.mjs";
import path from "node:path";

const fail = createFail("strip");
const USAGE = "npm run strip-example -- [options]";

export const help = `Usage: ${USAGE}

Reduces the template to a minimal app: removes the example guide and the demo
dashboard, and keeps the UI kit, navigation shell, auth and data layer.

Options:
  --dry-run     show the plan and stop; nothing is changed
  --yes         skip the confirmation prompt
  --skip-tsc    skip the type-checks (before and after)

It never runs on a dirty working tree or outside a git repository, so
everything it does can be undone: git restore . && git clean -fd`;

// ─── Configuration ──────────────────────────────────────────────
const OLD_GROUP = "dev";
const NEW_GROUP = "user";
const DEV_DIRS = [
  "screens/dev",
  "components/dev",
  "components/skeleton/dev",
  "lib/constants/dev",
  `app/(dashboard)/${OLD_GROUP}`,
];
const EXTRA_DELETE = ["app/(tabs)/data.tsx"];
const TABS_LAYOUT = "app/(tabs)/_layout.tsx";
const DASH_LAYOUT = "app/(dashboard)/_layout.tsx";
const OLD_GROUP_LAYOUT = `app/(dashboard)/${OLD_GROUP}/_layout.tsx`;
const NEW_GROUP_LAYOUT = `app/(dashboard)/${NEW_GROUP}/_layout.tsx`;
const REMOVED_TAB_NAMES = ["data"];
const REMOVED_GROUP_SCREENS = ["items", "profile"];
const RESOURCES_DIR = "hooks/resources/";
const SCRIPT_PATH = "scripts/commands/strip-example.mjs";

// ─── Templates ──────────────────────────────────────────────────
const TEMPLATES = {
  "screens/HomeScreen.tsx": `/**
 * screens/HomeScreen.tsx
 * Placeholder for the Home tab. Replace it with your own screen.
 */
import { TAB_BAR_CLEARANCE } from "@/components/navigation/tabbar";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/theme";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function HomeScreen() {
  const { theme, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.xs,
        padding: spacing.md,
        paddingBottom: insets.bottom + TAB_BAR_CLEARANCE,
        backgroundColor: theme.background,
      }}
    >
      <Text size="xxl" bold>
        Hello world
      </Text>
      <Text dim>Edit screens/HomeScreen.tsx to get started.</Text>
    </View>
  );
}
`,
  "app/(tabs)/index.tsx": `/**
 * app/(tabs)/index.tsx
 * Route file for the Home tab. The screen lives in screens/.
 */
export { default } from "@/screens/HomeScreen";
`,
  "screens/dashboard/DashboardHomeScreen.tsx": `/**
 * screens/dashboard/DashboardHomeScreen.tsx
 * Placeholder for the dashboard. Replace it with your own screen.
 */
import { Text } from "@/components/ui/text";
import { useTheme } from "@/theme";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DashboardHomeScreen() {
  const { theme, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.xs,
        padding: spacing.md,
        paddingBottom: insets.bottom + spacing.md,
        backgroundColor: theme.background,
      }}
    >
      <Text size="xxl" bold>
        Hello dashboard
      </Text>
      <Text dim>Edit screens/dashboard/DashboardHomeScreen.tsx to get started.</Text>
    </View>
  );
}
`,
  [`app/(dashboard)/${NEW_GROUP}/index.tsx`]: `/**
 * app/(dashboard)/${NEW_GROUP}/index.tsx
 * Route file for the dashboard home. The screen lives in screens/dashboard.
 */
export { default } from "@/screens/dashboard/DashboardHomeScreen";
`,
};

const FALLBACK_GROUP_LAYOUT = `/**
 * app/(dashboard)/${NEW_GROUP}/_layout.tsx
 * Layout of the ${NEW_GROUP} dashboard group.
 */
import { Stack } from "expo-router";

export default function UserLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
`;

// ─── JSX element removal (bracket-aware) ────────────────────────
/** Finds where the opening tag and the whole element end, or null. */
function elementEnd(src, start, tag) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (depth === 0 && c === "/" && src[i + 1] === ">")
      return { openEnd: i + 2, end: i + 2 };
    else if (depth === 0 && c === ">" && src[i - 1] !== "=") {
      const close = src.indexOf(`</${tag}>`, i);
      return close === -1
        ? null
        : { openEnd: i + 1, end: close + `</${tag}>`.length };
    }
  }
  return null;
}

/** Removes every <tag name="X" ...> element whose name is in `names`. */
function removeScreens(src, tag, names) {
  const removed = [];
  let out = src;
  let from = 0;
  for (;;) {
    const start = out.indexOf(`<${tag}`, from);
    if (start === -1) break;
    const found = elementEnd(out, start, tag);
    if (!found) break;
    const match = /name\s*=\s*["']([^"']+)["']/.exec(
      out.slice(start, found.openEnd),
    );
    if (match && names.includes(match[1])) {
      let a = start;
      let b = found.end;
      const lineStart = out.lastIndexOf("\n", a - 1) + 1;
      if (/^[ \t]*$/.test(out.slice(lineStart, a))) a = lineStart;
      const rest = /^[ \t]*\r?\n/.exec(out.slice(b));
      if (rest) b += rest[0].length;
      out = out.slice(0, a) + out.slice(b);
      removed.push(match[1]);
      from = a;
    } else {
      from = found.end;
    }
  }
  return { src: out, removed };
}

// ─── Plan ───────────────────────────────────────────────────────
/**
 * Adds the example strip to a plan. Returns the resources it kept and the
 * ones it removed as unused. Also used by the configure command.
 */
export function stripExample(plan) {
  const { state } = plan;

  // 1. The group layout is kept: moved to the new group, minus the demo screens.
  let groupLayout = state.get(OLD_GROUP_LAYOUT);
  if (typeof groupLayout !== "string") {
    plan.warnings.push(
      `${OLD_GROUP_LAYOUT} not found: a default group layout will be created.`,
    );
    groupLayout = FALLBACK_GROUP_LAYOUT;
  } else {
    const r = removeScreens(groupLayout, "Stack.Screen", REMOVED_GROUP_SCREENS);
    groupLayout = r.src;
    groupLayout = groupLayout.replaceAll(
      `/(dashboard)/${OLD_GROUP}`,
      `/(dashboard)/${NEW_GROUP}`,
    );
    plan.moved.push([OLD_GROUP_LAYOUT, NEW_GROUP_LAYOUT]);
  }

  // 2. Deletions.
  for (const d of DEV_DIRS) plan.removeTree(d);
  for (const p of EXTRA_DELETE) plan.remove(p);
  plan.write(NEW_GROUP_LAYOUT, groupLayout);

  // 3. New screens.
  for (const [p, content] of Object.entries(TEMPLATES)) plan.write(p, content);

  // 4. Data tab out of the tabs layout.
  const tabs = state.get(TABS_LAYOUT);
  if (typeof tabs !== "string") {
    plan.warnings.push(
      `${TABS_LAYOUT} not found: remove the Data tab by hand.`,
    );
  } else {
    const r = removeScreens(tabs, "Tabs.Screen", REMOVED_TAB_NAMES);
    if (r.removed.length === 0) {
      plan.warnings.push(
        `No <Tabs.Screen name="data"> found in ${TABS_LAYOUT}: remove the Data tab by hand.`,
      );
    } else {
      plan.write(TABS_LAYOUT, r.src);
    }
  }

  // 5. The guard constants and every link to the old group.
  const dash = state.get(DASH_LAYOUT);
  if (typeof dash === "string") {
    const next = dash
      .replace(
        /(VALID_DASHBOARD_GROUPS\s*(?::[^=]+)?=\s*\[)\s*["']dev["']\s*(\])/,
        `$1"${NEW_GROUP}"$2`,
      )
      .replace(
        /(DEFAULT_GROUP\s*(?::[^=]+)?=\s*)["']dev["']/,
        `$1"${NEW_GROUP}"`,
      );
    if (next === dash)
      plan.warnings.push(
        `Could not update VALID_DASHBOARD_GROUPS / DEFAULT_GROUP in ${DASH_LAYOUT}: set them to "${NEW_GROUP}" by hand.`,
      );
    else plan.write(DASH_LAYOUT, next);
  } else {
    plan.warnings.push(`${DASH_LAYOUT} not found.`);
  }
  for (const [p, content] of [...state]) {
    if (typeof content !== "string" || !CODE_EXT.includes(path.extname(p)))
      continue;
    if (p === NEW_GROUP_LAYOUT || p === SCRIPT_PATH || p in TEMPLATES) continue;
    if (content.includes(`/(dashboard)/${OLD_GROUP}`)) {
      plan.write(
        p,
        content.replaceAll(
          `/(dashboard)/${OLD_GROUP}`,
          `/(dashboard)/${NEW_GROUP}`,
        ),
      );
    }
  }

  // Example-only translations live under the "dev" key of every locale file.
  for (const [p, content] of [...state]) {
    if (!/^i18n\/locales\/[^/]+\.json$/.test(p)) continue;
    const locale = JSON.parse(content);
    if (!("dev" in locale)) continue;
    delete locale.dev;
    plan.write(p, `${JSON.stringify(locale, null, 2)}\n`);
  }

  // 6. Resources nothing imports any more.
  const { reachable, importers } = reachability(state);
  const unusedResources = [...state.keys()].filter(
    (p) =>
      p.startsWith(RESOURCES_DIR) && /\.r\.tsx?$/.test(p) && !reachable.has(p),
  );
  for (const p of unusedResources) plan.remove(p);
  const keptResources = [...state.keys()]
    .filter((p) => p.startsWith(RESOURCES_DIR) && /\.r\.tsx?$/.test(p))
    .map((p) => [p, [...(importers.get(p) ?? [])].slice(0, 3)]);

  return { unusedResources, keptResources };
}

/** True while the example folders are still in the project. */
export const hasExample = () => DEV_DIRS.some((d) => fs.existsSync(abs(d)));

/** Mentions of the removed example folders left in docs and comments. */
export function staleExampleMentions() {
  const stale =
    /screens\/dev|components\/dev|components\/skeleton\/dev|lib\/constants\/dev|\(dashboard\)\/dev|app\/\(dashboard\)\/dev/;
  return [...listTree()]
    .filter(
      ([p, c]) =>
        typeof c === "string" &&
        p !== SCRIPT_PATH &&
        !p.startsWith("scripts/") &&
        stale.test(c),
    )
    .map(([p]) => p);
}

/** Deletes the generated route types, which are rebuilt by the next start. */
export function dropStaleRoutes() {
  const staleRoutes = abs(".expo/types/router.d.ts");
  if (fs.existsSync(staleRoutes)) {
    fs.rmSync(staleRoutes);
    say(
      "Removed the generated .expo/types/router.d.ts (it is rebuilt on the next npx expo start).",
    );
  }
}

/** Checks that the project is a clean git repository. Fails otherwise. */
export function requireCleanGit(failWith, what) {
  if (!fs.existsSync(abs("package.json")) || !fs.existsSync(abs(DASH_LAYOUT))) {
    failWith(
      "Run this from the project root (the folder with package.json and app/).",
    );
  }
  const inRepo = git("rev-parse --is-inside-work-tree") === "true";
  if (!inRepo) {
    failWith(
      "This is not a git repository, so there would be no way back. Run git init, commit, then try again.",
    );
  }
  const dirty = git("status --porcelain");
  if (dirty) {
    failWith(
      `The working tree has uncommitted changes:\n${dirty.split("\n").slice(0, 10).join("\n")}\n\nCommit or stash them first, so ${what} can be undone cleanly.`,
    );
  }
  say(
    `Git: branch ${git("rev-parse --abbrev-ref HEAD") ?? "?"}, working tree clean.`,
  );
}

/** Asks the person to type "yes". Fails when they do not. */
export async function confirmPlan(failWith, values) {
  if (values.yes) return;
  if (!process.stdin.isTTY)
    failWith("No terminal to ask for confirmation. Pass --yes to proceed.");
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = (
    await rl.question(`\nApply this plan? Type "yes" to continue: `)
  )
    .trim()
    .toLowerCase();
  rl.close();
  if (answer !== "yes") failWith("Cancelled. Nothing was changed.");
}

// ─── Main ───────────────────────────────────────────────────────
export default async function main(argv) {
  const { values } = parse(argv, {
    options: {
      "dry-run": { type: "boolean" },
      yes: { type: "boolean" },
      "skip-tsc": { type: "boolean" },
    },
    usage: USAGE,
    fail,
  });

  if (!hasExample()) {
    fail("Nothing to strip: the example folders are already gone.");
  }
  requireCleanGit(fail, "the strip");

  // Plan.
  const plan = new Plan(listTree());
  const { unusedResources, keptResources } = stripExample(plan);
  say("\nStrip plan");
  say("==========");
  printPlan(plan);
  say("\nKept resources (still imported):");
  for (const [p, by] of keptResources)
    say(`  = ${p}   <- ${by.join(", ") || "?"}`);
  if (unusedResources.length) {
    say("Removed as unused:");
    for (const p of unusedResources) say(`  - ${p}`);
  }
  if (plan.warnings.length) {
    say("\nWarnings:");
    for (const w of plan.warnings) say(`  ! ${w}`);
  }

  if (values["dry-run"]) {
    say("\nDry run: nothing was changed.");
    return 0;
  }

  await confirmPlan(fail, values);

  // Baseline type-check.
  let baseline = null;
  if (!values["skip-tsc"]) {
    say("\nType-checking before the change...");
    baseline = runTsc();
    tscInsight(baseline, "before");
  }

  say("\nApplying...");
  applyPlan(plan);
  dropStaleRoutes();

  // Type-check after.
  let after = null;
  if (!values["skip-tsc"]) {
    say("\nType-checking after the change...");
    after = runTsc();
    tscInsight(after, "after");
    if (baseline && !baseline.ok && !after.ok)
      say(
        `  (${baseline.errors.length} error(s) were already there before the strip.)`,
      );
  }

  // Leftover mentions in docs and comments.
  const mentions = staleExampleMentions();
  if (mentions.length) {
    say("\nStill mention the removed example folders (update by hand):");
    for (const p of mentions) say(`  ${p}`);
  }

  say("\nDone. Next:");
  say(
    "  1. npx expo start -c   (rebuilds the typed routes and clears the cache)",
  );
  say("  2. Review with git status and git diff, then commit.");
  say("  3. Update the docs that still describe the example.");
  say("  Undo everything: git restore . && git clean -fd");
  return after && !after.ok ? 2 : 0;
}
