// coding-runner — eve's hands: the engine that turns an @eve task into a real
// code change.
//
// runCodingTask() prepares a per-task working copy of the target repo, then
// either shells out to an external coding CLI (when one is configured) or applies
// a deterministic simulated fix (DEMO/stub). Either way it computes a real git
// diff and synthesizes a result screenshot, returning a uniform RunCodingTaskOutput.
import { shouldSimulate } from "@slackbar/shared";
import type { RunCodingTaskInput, RunCodingTaskOutput } from "@slackbar/shared";
import { diffSnapshots, prepareWorkRepo, snapshotTree } from "./tree";
import { applyStubFix } from "./patches";
import { CodingCliUnavailableError, runCodingCli } from "./real";
import { diffArtifact, renderResultScreenshot } from "./svg";

export { parseCliNdjson, toolEventLogLines } from "./parse";
export type { CliParseResult } from "./parse";

function titleFromPrompt(prompt: string): string {
  const firstLine = prompt.split("\n").find((l) => l.trim().length > 0) ?? "Task";
  return firstLine.replace(/^@\w+\s*/, "").trim().slice(0, 76) || "Task";
}

export async function runCodingTask(input: RunCodingTaskInput): Promise<RunCodingTaskOutput> {
  const workDir = prepareWorkRepo(input.repo, input.taskId);
  const before = snapshotTree(workDir);
  const logLines: string[] = [];
  let mode: "real" | "stub" = input.forceStub || shouldSimulate() ? "stub" : "real";
  let summary = "";
  let title = titleFromPrompt(input.prompt);
  let ok = true;

  if (mode === "real") {
    try {
      logLines.push("starting coding CLI (--mode json) in working copy");
      const r = await runCodingCli({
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
        summary = `eve ran but reported an error:\n\n${r.errorMessage ?? "unknown error"}`;
      } else {
        summary = r.text || "eve completed without a textual summary.";
      }
    } catch (err) {
      // Smart-auto fallback: if the external CLI isn't runnable, simulate instead of failing.
      mode = "stub";
      logLines.push(
        err instanceof CodingCliUnavailableError
          ? "coding CLI unavailable — falling back to simulated run"
          : `coding CLI failed to launch (${(err as Error).message}) — simulating`,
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
    sessionId: `run_${input.taskId}`,
    mode,
    logLines,
  };
}
