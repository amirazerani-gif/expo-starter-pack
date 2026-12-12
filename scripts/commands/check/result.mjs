/**
 * scripts/commands/check/result.mjs
 * What a check returns: { status, summary, counts?, issues?, notes?, output? }.
 */
import { tail } from "../../lib/text.mjs";

export const passed = (summary, extra = {}) => ({
  status: "passed",
  summary,
  ...extra,
});
export const failed = (summary, extra = {}) => ({
  status: "failed",
  summary,
  ...extra,
});
export const couldNotRun = (summary, output = "", extra = {}) => ({
  status: "error",
  summary,
  ...(output ? { output: tail(output) } : {}),
  ...extra,
});
