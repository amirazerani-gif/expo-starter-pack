#!/usr/bin/env node
/**
 * scripts/cli.mjs
 * The one entry point for the project's scripts.
 *
 *   npm run cli                         list the commands
 *   npm run cli -- help <command>       the options of one command
 *   npm run cli -- <command> [options]  run a command
 *
 * Every command is a module in ./commands that default-exports an async
 * main(argv) returning the exit code, and exports its help text. To add one,
 * create the file there and list it in COMMANDS below. Shared helpers
 * (colours, argument parsing, git, paths) are in ./lib.
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { abs } from "./lib/paths.mjs";
import { bold, dim, say, yellow } from "./lib/ui.mjs";

/** `maintainer` commands are not part of the published template. */
const COMMANDS = [
  {
    name: "check",
    file: "./commands/check/index.mjs",
    summary: "Run tsc, lint, expo-doctor and the env check, in one report",
  },
  {
    name: "env",
    file: "./commands/env/index.mjs",
    summary: "Validate the EXPO_PUBLIC_* variables, or turn that on or off",
  },
  {
    name: "configure",
    file: "./commands/configure/index.mjs",
    summary: "Remove the example and the optional features you do not want",
  },
  {
    name: "gen-api",
    file: "./commands/gen-api.mjs",
    summary: "Regenerate api/schema.d.ts from the OpenAPI spec",
  },
  {
    name: "lang",
    file: "./commands/lang/index.mjs",
    summary: "List, add or remove the app languages, keeping app.json in step",
  },
  {
    name: "strip-example",
    file: "./commands/strip-example.mjs",
    summary: "Remove the example app; keep the UI kit, auth and data layer",
  },
  {
    name: "release",
    file: "./commands/release.mjs",
    maintainer: true,
    summary: "Build, verify and publish the template to npm",
  },
];

const fileUrl = (c) => new URL(c.file, import.meta.url);
const available = (c) => fs.existsSync(fileURLToPath(fileUrl(c)));

/** The package.json scripts that run this CLI, as [script name, cli arguments]. */
function shortcuts() {
  try {
    const pkg = JSON.parse(fs.readFileSync(abs("package.json"), "utf8"));
    return Object.entries(pkg.scripts ?? {})
      .filter(([, cmd]) => /scripts[\\/]cli\.mjs/.test(cmd))
      .map(([name, cmd]) => [
        name,
        cmd.replace(/^.*scripts[\\/]cli\.mjs\s*/, ""),
      ])
      .filter(([, args]) => args);
  } catch {
    return [];
  }
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = keep;
    }
  }
  return row[b.length];
}

function overview() {
  const listed = COMMANDS.filter(available);
  const width = Math.max(...listed.map((c) => c.name.length));
  say(bold("Expo Starter Pack scripts"));
  say();
  say("Usage: npm run cli -- <command> [options]");
  say("       npm run cli -- help <command>");
  say();
  say("Commands:");
  for (const c of listed) say(`  ${c.name.padEnd(width)}  ${c.summary}`);
  const links = shortcuts();
  if (links.length) {
    const w = Math.max(...links.map(([n]) => `npm run ${n}`.length));
    say();
    say("Shortcuts (package.json):");
    for (const [name, args] of links)
      say(`  ${`npm run ${name}`.padEnd(w)}  ${dim(`cli ${args}`)}`);
  }
}

async function load(command) {
  return import(fileUrl(command).href);
}

function find(name) {
  const command = COMMANDS.find((c) => c.name === name);
  if (command && !available(command)) {
    console.error(
      `\n[cli] "${name}" is only available in the template repository: it is not part of the published template.\n`,
    );
    process.exit(2);
  }
  if (!command) {
    const names = COMMANDS.filter(available).map((c) => c.name);
    const close = names.filter(
      (n) => distance(name, n) <= 2 || n.startsWith(name),
    );
    console.error(`\n[cli] Unknown command: ${name}`);
    if (close.length) console.error(`      Did you mean: ${close.join(", ")}?`);
    console.error("      Run `npm run cli` to list the commands.\n");
    process.exit(2);
  }
  return command;
}

const [name, ...rest] = process.argv.slice(2);

if (!name || ["help", "--help", "-h"].includes(name)) {
  if (name === "help" && rest[0]) {
    say((await load(find(rest[0]))).help);
  } else {
    overview();
  }
  process.exit(0);
}

const command = find(name);
const module = await load(command);
if (rest.includes("--help") || rest.includes("-h")) {
  say(module.help);
  process.exit(0);
}

try {
  process.exit((await module.default(rest)) ?? 0);
} catch (e) {
  console.error(
    `\n${yellow("[cli]")} ${name} stopped unexpectedly:\n${e.stack ?? e}\n`,
  );
  process.exit(1);
}
