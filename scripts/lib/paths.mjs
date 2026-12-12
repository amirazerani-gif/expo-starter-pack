/**
 * scripts/lib/paths.mjs
 * Project-relative paths. Commands run from the project root, and write
 * paths with "/" on every platform.
 */
import fs from "node:fs";
import path from "node:path";

export const toPosix = (p) => p.split(path.sep).join("/");
/** A project-relative path as an absolute one. */
export const abs = (p) => path.join(process.cwd(), ...p.split("/"));
export const has = (p) => fs.existsSync(abs(p));
