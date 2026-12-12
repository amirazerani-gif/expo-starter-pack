/**
 * scripts/lib/args.mjs
 * Argument parsing for every command, on Node's built-in parser. Unknown
 * options and missing values stop the command with a short message and the
 * usage line. (--help is handled by cli.mjs before a command runs.)
 */
import { parseArgs } from "node:util";

/**
 * parse(argv, { options, allowPositionals, usage, fail })
 * `options` is the util.parseArgs schema; `fail(message, code)` ends the run.
 * Returns { values, positionals }.
 */
export function parse(
  argv,
  { options = {}, allowPositionals = false, usage = "", fail },
) {
  try {
    return parseArgs({ args: argv, options, allowPositionals, strict: true });
  } catch (e) {
    const message = String(e.message)
      .split("\n")[0]
      .replace(/\. To specify a positional argument.*$/, "");
    return fail(
      `${message}${usage ? `\n\nUsage: ${usage}` : ""}\nRun with --help for all options.`,
      2,
    );
  }
}
