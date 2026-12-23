/**
 * scripts/commands/configure/prompt.mjs
 * The checklist the configure command asks with: arrow keys move, space ticks
 * [*] or unticks [ ], enter confirms. Everything starts ticked (kept).
 */
import readline from "node:readline";
import { bold, dim, green } from "../../lib/ui.mjs";

/** Returns the ids of the items left ticked. */
export function checklist(title, items) {
  const input = process.stdin;
  const out = process.stdout;
  const on = items.map(() => true);
  let cursor = 0;
  let drawn = 0;

  const frame = () => [
    bold(title),
    dim("↑/↓ move   space keeps or removes   a all   enter continues"),
    "",
    ...items.map((item, i) => {
      const box = on[i] ? green("[*]") : "[ ]";
      const line = `${i === cursor ? ">" : " "} ${box} ${item.label}  ${dim(item.hint ?? "")}`;
      return on[i] ? line : `${line}  ${dim("(will be removed)")}`;
    }),
  ];

  const draw = () => {
    if (drawn) out.write(`\x1b[${drawn}A\x1b[0J`);
    const lines = frame();
    out.write(`${lines.join("\n")}\n`);
    drawn = lines.length;
  };

  return new Promise((resolve) => {
    readline.emitKeypressEvents(input);
    input.setRawMode(true);
    input.resume();
    draw();

    const finish = () => {
      input.setRawMode(false);
      input.pause();
      input.removeListener("keypress", onKey);
      resolve(items.filter((_, i) => on[i]).map((item) => item.id));
    };

    function onKey(_, key = {}) {
      if (key.ctrl && key.name === "c") {
        input.setRawMode(false);
        out.write("\n");
        process.exit(130);
      }
      if (key.name === "up" || key.name === "k")
        cursor = (cursor + items.length - 1) % items.length;
      else if (key.name === "down" || key.name === "j")
        cursor = (cursor + 1) % items.length;
      else if (key.name === "space") on[cursor] = !on[cursor];
      else if (key.name === "a") {
        const all = on.every(Boolean);
        on.fill(!all);
      } else if (key.name === "return") return finish();
      draw();
    }

    input.on("keypress", onKey);
  });
}
