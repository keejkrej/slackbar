// Real execution: spawn the pi coding agent headlessly in the work copy and
// parse its NDJSON. Hardened against the known footguns: stdin is 'ignore' (pi
// blocks on non-TTY piped stdin), the prompt is an argv entry, and an
// AbortController enforces a hard timeout with SIGTERM cleanup.
import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { piDir } from "@slackbar/shared";
import { parsePiNdjson, toolEventLogLines } from "./parse";

export interface RunPiCliOpts {
  workDir: string;
  prompt: string;
  attachments?: string[];
  contextText?: string;
  tools?: string[];
  model?: string;
  timeoutMs?: number;
}

export interface RunPiCliResult {
  text: string;
  logLines: string[];
  errored: boolean;
  errorMessage?: string;
}

export class PiUnavailableError extends Error {}

export async function runPiCli(opts: RunPiCliOpts): Promise<RunPiCliResult> {
  const piScript = resolve(piDir(), "pi-test.sh");
  if (!existsSync(piScript)) {
    throw new PiUnavailableError(`pi runner not found at ${piScript} (set PI_DIR)`);
  }

  const args = ["--mode", "json", "-a", "--no-session"];
  if (opts.model) args.push("--model", opts.model);
  if (opts.tools && opts.tools.length > 0) args.push("--tools", opts.tools.join(","));

  if (opts.contextText && opts.contextText.trim().length > 0) {
    const ctxPath = resolve(opts.workDir, ".slackbar-context.md");
    writeFileSync(ctxPath, opts.contextText, "utf8");
    args.push(`@${ctxPath}`);
  }
  for (const a of opts.attachments ?? []) {
    if (existsSync(a)) args.push(`@${a}`);
  }
  args.push(opts.prompt);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 180_000);

  let stdout = "";
  let stderr = "";
  try {
    await new Promise<void>((resolvePromise, reject) => {
      const child = spawn(piScript, args, {
        cwd: opts.workDir,
        stdio: ["ignore", "pipe", "pipe"],
        env: process.env,
        signal: controller.signal,
      });
      child.stdout.on("data", (d) => {
        stdout += d.toString();
      });
      child.stderr.on("data", (d) => {
        stderr += d.toString();
      });
      child.on("error", reject);
      child.on("close", () => resolvePromise());
    });
  } catch (err) {
    if (controller.signal.aborted) {
      return {
        text: "",
        logLines: [],
        errored: true,
        errorMessage: `pi timed out after ${(opts.timeoutMs ?? 180_000) / 1000}s`,
      };
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  const parsed = parsePiNdjson(stdout);
  return {
    text: parsed.finalText,
    logLines: toolEventLogLines(parsed.toolEvents),
    errored: parsed.errored,
    errorMessage:
      parsed.errorMessage ?? (parsed.errored ? stderr.trim().slice(-400) || "pi reported an error" : undefined),
  };
}
