/**
 * scripts/commands/check/exec.mjs
 * Runs a shell command for a check, and can never leave the run stuck.
 */
import { execSync, spawn } from "node:child_process";
import { seconds } from "../../lib/text.mjs";

/** How long one check may run before it is stopped and reported as stuck. */
export const CHECK_TIMEOUT_MS =
  (Number(process.env.CHECK_TIMEOUT_SECONDS) || 180) * 1000;

const active = new Set();
let listening = false;

/** Stops a command and everything it started (a plain kill leaves npx's children running). */
function killTree(child) {
  try {
    if (process.platform === "win32")
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    /* already gone */
  }
}

function stopOnCtrlC() {
  if (listening) return;
  listening = true;
  process.on("SIGINT", () => {
    for (const child of active) killTree(child);
    process.exit(130);
  });
}

/**
 * Runs a shell command. It resolves with { code, stdout, stderr }, and rejects
 * only when the command runs longer than CHECK_TIMEOUT_MS, so a stuck tool
 * becomes a visible result (with its last output) instead of a frozen screen.
 */
export function run(command) {
  stopOnCtrlC();
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(command, {
      cwd: process.cwd(),
      shell: true,
      detached: process.platform !== "win32",
      windowsHide: true,
      // stdin is closed: nothing a tool does can end up waiting for input.
      stdio: ["ignore", "pipe", "pipe"],
      // Plain text output: the parsers read it.
      env: { ...process.env, CI: "1", NO_COLOR: "1", FORCE_COLOR: "0" },
    });
    active.add(child);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      active.delete(child);
      killTree(child);
      const error = new Error(`timed out after ${seconds(CHECK_TIMEOUT_MS)}`);
      error.timedOut = true;
      error.output = `${stdout}\n${stderr}`;
      reject(error);
    }, CHECK_TIMEOUT_MS);

    const done = (code, spawnError = null) => {
      if (settled) return;
      settled = true;
      active.delete(child);
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr, spawnError });
    };
    child.on("error", (e) => done(1, e));
    child.on("close", (code) => done(code));
  });
}
