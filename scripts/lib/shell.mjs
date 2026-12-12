/**
 * scripts/lib/shell.mjs
 * Running commands and git from a script.
 */
import { execSync } from "node:child_process";

/** Runs a command and returns its trimmed output. Throws when it fails. */
export function sh(cmd, opts = {}) {
  return execSync(cmd, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...opts,
  }).trim();
}

/** Runs a git command and returns its trimmed output, or null when it fails. */
export function git(args, opts = {}) {
  try {
    return sh(`git ${args}`, {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "ignore"],
      ...opts,
    });
  } catch {
    return null;
  }
}
