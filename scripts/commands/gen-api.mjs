/**
 * scripts/commands/gen-api.mjs
 * The `gen-api` command: regenerates api/schema.d.ts from the OpenAPI spec
 * with openapi-typescript. The spec is OPENAPI_URL (a URL or a file path), read
 * from the shell or from .env (a shell value wins), else openapi/openapi.yaml.
 * The tooling is fetched with npx on first use, so it needs internet access.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { parse } from "../lib/args.mjs";
import { abs, has } from "../lib/paths.mjs";
import { createFail, say } from "../lib/ui.mjs";

const fail = createFail("gen:api");
const USAGE = "npm run gen:api";
const DEFAULT_SPEC = "openapi/openapi.yaml";
const OUTPUT = "api/schema.d.ts";

export const help = `Usage: ${USAGE}

Regenerates ${OUTPUT} from the OpenAPI spec with openapi-typescript.

The spec is OPENAPI_URL (a URL or a file path), read from the shell or from
.env (a shell value wins). Without it, ${DEFAULT_SPEC} is used.

The tooling is fetched with npx on first use, so this needs internet access.
Never edit ${OUTPUT} by hand: run this again whenever the API changes, and
TypeScript points at every call that no longer matches.`;

/** OPENAPI_URL from the shell, else from .env, else empty. */
function specSource() {
  if (process.env.OPENAPI_URL) return process.env.OPENAPI_URL;
  if (!has(".env")) return "";
  try {
    return parseEnv(fs.readFileSync(abs(".env"), "utf8")).OPENAPI_URL ?? "";
  } catch {
    return "";
  }
}

export default async function main(argv) {
  parse(argv, { usage: USAGE, fail });

  const source = specSource() || DEFAULT_SPEC;
  const isUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(source);
  // Relative paths are relative to the project; absolute paths work as they are.
  if (!isUrl && !fs.existsSync(path.resolve(source)))
    fail(`The spec file was not found: ${source}`, 1);

  say(`[gen:api] ${source} -> ${OUTPUT}`);
  try {
    execSync(
      `npx -y -p typescript@5 -p openapi-typescript@7 openapi-typescript "${source}" -o ${OUTPUT}`,
      { stdio: "inherit" },
    );
  } catch (e) {
    return e.status ?? 1;
  }
  return 0;
}
