/**
 * scripts/commands/check/github.mjs
 * What the run adds when it is running in GitHub Actions: an annotation per
 * issue (up to 10 per check: errors for blocking checks, warnings for lint),
 * and a summary on the run page.
 */
import fs from "node:fs";
import { firstLine, seconds } from "../../lib/text.mjs";
import { say } from "../../lib/ui.mjs";
import { reportedOnly } from "./labels.mjs";
import { MAX_DETAIL_LINES, errorsFirst } from "./report.mjs";

/** GitHub shows at most 10 annotations of each kind per step. */
const MAX_ANNOTATIONS = 10;

export function emitGithub(results, { ok }) {
  const esc = (s) =>
    String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  const escProp = (s) => esc(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

  say();
  for (const r of results) {
    // Blocking checks annotate as errors; lint (not blocking) as warnings.
    const level = r.blocking ? "error" : "warning";
    const list = r.issues
      .filter((i) => i.severity === "error")
      .slice(0, MAX_ANNOTATIONS);
    for (const i of list) {
      const props = [
        i.file ? `file=${escProp(i.file)}` : null,
        i.line ? `line=${i.line}` : null,
        i.column ? `col=${i.column}` : null,
        `title=${escProp(`${r.name}: ${i.code}`)}`,
      ]
        .filter(Boolean)
        .join(",");
      const text = i.details?.length
        ? [i.message, ...i.details].join("\n")
        : firstLine(i.message);
      say(`::${level} ${props}::${esc(text)}`);
    }
    if (r.status === "error")
      say(`::${level} title=${escProp(r.name)}::${esc(r.summary)}`);
    if (r.off)
      say(
        `::warning title=${escProp(r.name)}::${esc(`${r.name} is ${r.summary}`)}`,
      );
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    const mark = { passed: "✅", failed: "❌", error: "⚠️", skipped: "⏭️" };
    const lines = [
      `## Project checks: ${ok ? "passed" : "failed"}`,
      "",
      "| Check | Result | Details | Time |",
      "|---|---|---|---|",
      ...results.map((r) => {
        const word = r.off
          ? "turned off"
          : reportedOnly(r)
            ? "reported (not blocking)"
            : r.status;
        const icon = r.off || reportedOnly(r) ? "⚠️" : mark[r.status];
        return `| ${r.name} | ${icon} ${word} | ${r.summary} | ${r.status === "skipped" ? "" : seconds(r.durationMs)} |`;
      }),
    ];
    for (const r of results) {
      if (
        r.status === "skipped" ||
        r.issues.length === 0 ||
        r.status === "passed"
      )
        continue;
      lines.push("", `### ${r.name}`, "");
      for (const i of errorsFirst(r.issues).slice(0, 25)) {
        const where = i.file
          ? `\`${i.file}${i.line ? `:${i.line}` : ""}\` `
          : "";
        lines.push(
          `- ${where}**${i.code}** ${firstLine(i.message).replace(/\|/g, "\\|")}`,
        );
        for (const d of (i.details ?? []).slice(0, MAX_DETAIL_LINES))
          lines.push(`  - ${d.replace(/\|/g, "\\|")}`);
      }
      if (r.issues.length > 25)
        lines.push(
          `- ...and ${r.issues.length - 25} more (see the JSON report)`,
        );
    }
    try {
      fs.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `${lines.join("\n")}\n`,
      );
    } catch {
      /* the summary is a nicety; never fail the run for it */
    }
  }
}
