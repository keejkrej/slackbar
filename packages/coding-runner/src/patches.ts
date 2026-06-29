// Deterministic "fix" applied to the work copy in stub/DEMO mode. Co-designed
// with the bundled sandbox-repo's planted bug so the demo produces an authentic
// git diff (and therefore a real screenshot) with no model or API keys. Falls
// back to a small illustrative edit for arbitrary repos.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

interface KnownPatch {
  file: string;
  find: string;
  replace: string;
  title: string;
  summary: string;
}

const KNOWN_PATCHES: KnownPatch[] = [
  {
    file: "src/cart.js",
    find: "for (let i = 0; i <= items.length; i++) {",
    replace: "for (let i = 0; i < items.length; i++) {",
    title: "Fix off-by-one in cartTotal()",
    summary: [
      "**Root cause.** `cartTotal()` looped with `i <= items.length`, so the final",
      "iteration read `items[items.length]` — `undefined` — and `undefined.price`",
      "threw / produced `NaN` for every non-empty cart.",
      "",
      "**Fix.** Changed the loop bound to `i < items.length` so it stops at the last",
      "real element.",
      "",
      "**Verification.** `npm test` now passes — the previously-failing",
      "`cartTotal sums line items` case is green, and the empty-cart case still",
      "returns `0`.",
    ].join("\n"),
  },
];

export interface StubFixResult {
  title: string;
  summary: string;
  ok: boolean;
}

export function applyStubFix(workDir: string, prompt: string): StubFixResult {
  for (const p of KNOWN_PATCHES) {
    const abs = resolve(workDir, p.file);
    if (!existsSync(abs)) continue;
    const content = readFileSync(abs, "utf8");
    if (!content.includes(p.find)) continue;
    writeFileSync(abs, content.replace(p.find, p.replace), "utf8");
    return { title: p.title, summary: p.summary, ok: true };
  }

  // Fallback for arbitrary repos: leave a small, honest trace so the diff is real.
  const note = resolve(workDir, "SLACKBAR_NOTES.md");
  const stamp = `\n## Requested change\n\n> ${prompt.slice(0, 200).replace(/\n/g, " ")}\n\n` +
    "Triaged by **eve** (simulated run). Connect provider keys to let eve make the real code change.\n";
  if (existsSync(note)) appendFileSync(note, stamp, "utf8");
  else writeFileSync(note, `# Notes${stamp}`, "utf8");
  return {
    title: "Triaged request",
    summary:
      "Ran in **simulated mode** (no provider keys detected), so eve recorded the request " +
      "instead of changing code. Set `ANTHROPIC_API_KEY` / `AI_GATEWAY_API_KEY` and switch to " +
      "LIVE mode to have eve implement the fix for real.",
    ok: true,
  };
}
