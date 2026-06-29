// pi-connector — the bridge from slackbar to the pi coding agent.
//
// runPiTask() prepares a per-task working copy of the target repo, then either
// spawns the real pi CLI (when provider keys are present) or applies a
// deterministic simulated fix (DEMO/stub). Either way it computes a real git
// diff and synthesizes a result screenshot, returning a uniform RunPiTaskOutput.
import { shouldStubPi } from "@slackbar/shared";
import type { RunPiTaskInput, RunPiTaskOutput } from "@slackbar/shared";
import { diffSnapshots, prepareWorkRepo, snapshotTree } from "./tree";
import { applyStubFix } from "./patches";
import { PiUnavailableError, runPiCli } from "./real";
import { diffArtifact, renderResultScreenshot } from "./svg";

export { parsePiNdjson, toolEventLogLines } from "./parse";
export type { PiParseResult } from "./parse";

function titleFromPrompt(prompt: string): string {
  const firstLine = prompt.split("\n").find((l) => l.trim().length > 0) ?? "Task";
  return firstLine.replace(/^@\w+\s*/, "").trim().slice(0, 76) || "Task";
}

export async function runPiTask(input: RunPiTaskInput): Promise<RunPiTaskOutput> {
  const workDir = prepareWorkRepo(input.repo, input.taskId);
  const before = snapshotTree(workDir);
  const logLines: string[] = [];
  let mode: "real" | "stub" = input.forceStub || shouldStubPi() ? "stub" : "real";
  let summary = "";
  let title = titleFromPrompt(input.prompt);
  let ok = true;

  if (mode === "real") {
    try {
      logLines.push("starting pi (--mode json) in working copy");
      const r = await runPiCli({
        workDir,
        prompt: input.prompt,
        attachments: input.attachments,
        contextText: input.contextText,
        tools: input.tools,
        model: input.model,
      });
      logLines.push(...r.logLines);
      if (r.errored) {
        ok = false;
        summary = `pi ran but reported an error:\n\n${r.errorMessage ?? "unknown error"}`;
      } else {
        summary = r.text || "pi completed without a textual summary.";
      }
    } catch (err) {
      // Smart-auto fallback: if the real CLI isn't runnable, simulate instead of failing.
      mode = "stub";
      logLines.push(
        err instanceof PiUnavailableError
          ? "pi CLI unavailable — falling back to simulated run"
          : `pi failed to launch (${(err as Error).message}) — simulating`,
      );
    }
  }

  if (mode === "stub") {
    logLines.push("read repository", "applying fix", "running tests");
    const fix = applyStubFix(workDir, input.prompt);
    title = fix.title;
    ok = fix.ok;
    summary = fix.summary;
  }

  const { diff, changedFiles } = diffSnapshots(before, snapshotTree(workDir));
  logLines.push(
    changedFiles.length > 0
      ? `diff computed: ${changedFiles.length} file(s) changed`
      : "no file changes produced",
  );

  const statusLabel =
    changedFiles.length === 0
      ? "no changes"
      : `${changedFiles.length} file${changedFiles.length === 1 ? "" : "s"} changed`;

  const artifacts = [];
  artifacts.push(renderResultScreenshot({ taskId: input.taskId, title, changedFiles, diff, statusLabel, ok }));
  if (diff.trim().length > 0) artifacts.push(diffArtifact(diff, changedFiles));

  return {
    summary,
    diff,
    changedFiles,
    artifacts,
    sessionId: `pi_${input.taskId}`,
    mode,
    logLines,
  };
}
