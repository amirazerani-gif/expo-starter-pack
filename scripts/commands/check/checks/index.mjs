/**
 * scripts/commands/check/checks/index.mjs
 * The checks `npm run check` runs, in the order of the report.
 *
 * To add a check: create a file here that default-exports
 *   { id, name, command, blocking, expectedMs, run(options) }
 * where run() returns passed(), failed() or couldNotRun() from ../result.mjs,
 * then list it below. (blocking: a failure fails the run. strictBlocks: true
 * makes --strict turn a non-blocking check into a blocking one.)
 */
import doctor from "./doctor.mjs";
import env from "./env.mjs";
import languages from "./languages.mjs";
import lint from "./lint.mjs";
import tsc from "./tsc.mjs";

export const CHECKS = [tsc, env, languages, lint, doctor];
