/**
 * scripts/lib/text.mjs
 * Small string helpers shared by the commands.
 */
export const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
export const firstLine = (s) => s.split("\n")[0].trim();
export const clip = (s, n = 110) =>
  s.length > n ? `${s.slice(0, n - 3)}...` : s;
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;

/** The last `max` characters of a command's output, without colour codes. */
export function tail(s, max = 1500) {
  const t = stripAnsi(s).trim();
  return t.length > max ? `...${t.slice(-max)}` : t;
}
