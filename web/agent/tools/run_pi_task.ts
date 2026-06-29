import { randomUUID } from "node:crypto";
import { repoPath } from "@slackbar/shared";
import { runPiTask } from "@slackbar/pi-connector";
import { defineTool } from "eve/tools";
import { z } from "zod";

// The headline tool: hands a coding task to the pi agent. Runs in a fresh
// working copy of the target repo, returns a summary + unified diff + result
// screenshot. The rich result rides on `action.result` for slackbar to render;
// toModelOutput keeps the model's context small (no diffs/images inline).
export default defineTool({
  description:
    "Run the pi coding agent on a task in the target repository. Makes the code change, " +
    "computes a git diff, runs available tests, and returns a summary plus a result screenshot. " +
    "Use a precise, self-contained prompt describing exactly what to change.",
  inputSchema: z.object({
    prompt: z.string().describe("Self-contained instruction for what to implement or fix."),
    repo: z.string().optional().describe("Absolute path to the repo to work in. Defaults to the configured repo."),
    attachments: z
      .array(z.string())
      .optional()
      .describe("Absolute paths to screenshots/files to pass to pi as @-attachments."),
    contextText: z.string().optional().describe("Extra context (e.g. a GitHub issue body) to give pi."),
    taskId: z.string().optional().describe("Correlation id; a random one is used if omitted."),
  }),
  async execute(input) {
    const out = await runPiTask({
      taskId: input.taskId ?? `eve_${randomUUID().slice(0, 8)}`,
      prompt: input.prompt,
      repo: input.repo ?? repoPath(),
      attachments: input.attachments,
      contextText: input.contextText,
    });
    return out;
  },
  toModelOutput(out) {
    const files = out.changedFiles.length;
    return {
      type: "text",
      value:
        `pi (${out.mode}) finished: ${files} file${files === 1 ? "" : "s"} changed, ` +
        `${out.artifacts.length} artifact(s). Summary: ${out.summary.slice(0, 300)}`,
    };
  },
});
