/**
 * scripts/lib/ui.mjs
 * Terminal output shared by every command: colours, say and fail.
 */
export const useColor =
  !process.env.NO_COLOR && (process.stdout.isTTY || !!process.env.FORCE_COLOR);
const paint = (code, s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);

export const green = (s) => paint(32, s);
export const red = (s) => paint(31, s);
export const yellow = (s) => paint(33, s);
export const dim = (s) => paint(2, s);
export const bold = (s) => paint(1, s);

export const say = (s = "") => console.log(s);

/** Makes a fail(message, code = 1) that prints "[scope] message" and exits. */
export function createFail(scope) {
  return (message, code = 1) => {
    console.error(`\n[${scope}] ${message}\n`);
    process.exit(code);
  };
}
