import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCliNdjson, toolEventLogLines } from "../src/parse.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = readFileSync(resolve(here, "fixtures/cart-fix.ndjson"), "utf8");

describe("parseCliNdjson", () => {
  it("extracts the final assistant text from the NDJSON stream", () => {
    const r = parseCliNdjson(fixture);
    expect(r.finalText).toContain("off-by-one");
    expect(r.finalText).toContain("i < items.length");
    expect(r.errored).toBe(false);
    expect(r.stopReason).toBe("stop");
  });

  it("ignores the session header and thinking blocks (text only)", () => {
    const r = parseCliNdjson(fixture);
    expect(r.finalText).not.toContain("The loop bound is wrong");
    expect(r.finalText.startsWith("I found")).toBe(true);
  });

  it("collects tool events into log lines", () => {
    const r = parseCliNdjson(fixture);
    const names = r.toolEvents.map((e) => e.toolName);
    expect(names).toEqual(["read", "edit", "bash"]);
    const lines = toolEventLogLines(r.toolEvents);
    expect(lines).toContain("read: src/cart.js");
    expect(lines).toContain("bash: npm test");
  });

  it("flags errored runs via stopReason", () => {
    const errored = parseCliNdjson(
      '{"type":"message_end","message":{"role":"assistant","content":[{"type":"text","text":"boom"}],"stopReason":"error","errorMessage":"model failure"}}',
    );
    expect(errored.errored).toBe(true);
    expect(errored.errorMessage).toBe("model failure");
  });

  it("tolerates malformed lines without throwing", () => {
    const r = parseCliNdjson('not json\n{"type":"agent_start"}\n{bad\n');
    expect(r.finalText).toBe("");
    expect(r.errored).toBe(false);
  });
});
