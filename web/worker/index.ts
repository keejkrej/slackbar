// The task runner. A long-lived process that claims queued tasks, drives the
// chosen EveSession (real-eve proxy in LIVE, in-process simulator in DEMO),
// persists every eve stream event + artifact to SQLite (the SSE bus), and
// finalizes the agent's in-thread reply. Producer side of the SQLite-as-bus
// design — the Next SSE route is the consumer.
import { basename } from "node:path";
import { isFailureEvent, isTerminalEvent, resolveMode } from "@slackbar/shared";
import type { AttachmentRef, EveRunInput, EveStreamEvent, RunCodingTaskOutput, TaskContext } from "@slackbar/shared";
import {
  addArtifact,
  addNotification,
  appendTaskEvent,
  claimNextQueuedTask,
  getTaskCommentId,
  getTaskContext,
  markTaskFailed,
  markTaskSucceeded,
  setTaskSession,
  updateCommentBody,
} from "../lib/repo";
import { EveSimulatorSession, createEveSession } from "../lib/eve-session/index";

type ClaimedTask = NonNullable<ReturnType<typeof claimNextQueuedTask>>;

let running = true;
const stop = () => {
  running = false;
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function buildMessage(ctx: ReturnType<typeof getTaskContext> & object): string {
  let m = ctx.prompt;
  m += `\n\nRepository to work in: ${ctx.repo}`;
  if (ctx.attachmentPaths.length) m += `\nAttachments: ${ctx.attachmentPaths.join(", ")}`;
  if (ctx.contextText) m += `\n\n${ctx.contextText}`;
  return m;
}

function toContext(ctx: NonNullable<ReturnType<typeof getTaskContext>>): TaskContext {
  const attachments: AttachmentRef[] = ctx.attachmentPaths.map((p) => ({
    id: "",
    kind: "file",
    name: basename(p),
    url: "",
    path: p,
  }));
  return {
    prompt: ctx.prompt,
    repo: ctx.repo,
    attachments,
    requester: ctx.requester?.name,
  };
}

function persist(taskId: string, ev: EveStreamEvent): void {
  const data = (ev as { data?: Record<string, unknown> }).data ?? {};
  appendTaskEvent(taskId, {
    type: ev.type,
    turnId: data.turnId as string | undefined,
    stepIndex: data.stepIndex as number | undefined,
    payload: data,
  });
}

async function consume(
  session: { run(i: EveRunInput): AsyncIterable<EveStreamEvent> },
  input: EveRunInput,
  task: ClaimedTask,
  commentId: string | undefined,
  allowFallback: boolean,
): Promise<void> {
  let started = false;
  let finalMessage: string | undefined;
  let lastOutput: RunCodingTaskOutput | undefined;
  let failed = false;
  let failMsg = "";

  try {
    for await (const ev of session.run(input)) {
      started = true;
      persist(task.id, ev);

      if (ev.type === "action.result") {
        const result = (ev.data as { result?: { kind?: string; toolName?: string; output?: unknown } }).result;
        if (result?.kind === "tool-result" && result.toolName === "run_coding_task") {
          const out = result.output as RunCodingTaskOutput;
          lastOutput = out;
          if (out?.sessionId) setTaskSession(task.id, out.sessionId);
          for (const a of out?.artifacts ?? []) addArtifact(task.id, a);
          for (const line of out?.logLines ?? []) {
            appendTaskEvent(task.id, { type: "runner.log", payload: { message: line } });
          }
        }
      } else if (ev.type === "message.completed") {
        const m = (ev.data as { message?: string | null }).message;
        if (m) finalMessage = m;
      } else if (isFailureEvent(ev)) {
        failed = true;
        failMsg = (ev.data as { message?: string }).message ?? "task failed";
      }

      if (isTerminalEvent(ev)) {
        // keep reading until the generator naturally ends
      }
    }
  } catch (err) {
    if (!started && allowFallback) {
      appendTaskEvent(task.id, {
        type: "runner.log",
        payload: { message: `eve runtime unreachable — falling back to the local simulator` },
      });
      await consume(new EveSimulatorSession(), input, task, commentId, false);
      return;
    }
    failed = true;
    failMsg = (err as Error).message;
  }

  if (failed) {
    markTaskFailed(task.id, failMsg || "failed");
    if (commentId) updateCommentBody(commentId, `⚠️ **Task failed.** ${failMsg}`);
    if (task.requester_id) addNotification(task.requester_id, task.id, "task_failed", failMsg.slice(0, 140));
  } else {
    const summary = finalMessage || lastOutput?.summary || "Done.";
    if (commentId) updateCommentBody(commentId, summary);
    markTaskSucceeded(task.id, summary);
    if (task.requester_id) addNotification(task.requester_id, task.id, "task_done", summary.slice(0, 140));
  }
}

async function processTask(task: ClaimedTask): Promise<void> {
  const ctx = getTaskContext(task.id);
  const commentId = getTaskCommentId(task.id);
  if (!ctx) {
    markTaskFailed(task.id, "could not load task context");
    return;
  }
  const input: EveRunInput = {
    message: buildMessage(ctx),
    context: toContext(ctx),
    taskId: task.id,
  };
  const session = createEveSession(task.mode);
  console.log(`[worker] running task ${task.id.slice(0, 8)} (${task.mode}) — "${ctx.prompt.slice(0, 60)}"`);
  await consume(session, input, task, commentId, task.mode === "live");
  console.log(`[worker] finished task ${task.id.slice(0, 8)}`);
}

async function main(): Promise<void> {
  console.log(`[worker] started — default mode: ${resolveMode()}. Polling for tasks…`);
  while (running) {
    let task: ClaimedTask | undefined;
    try {
      task = claimNextQueuedTask();
    } catch (err) {
      console.error("[worker] claim error:", (err as Error).message);
      await sleep(1000);
      continue;
    }
    if (!task) {
      await sleep(500);
      continue;
    }
    try {
      await processTask(task);
    } catch (err) {
      console.error("[worker] task error:", (err as Error).message);
      try {
        markTaskFailed(task.id, (err as Error).message);
      } catch {
        /* ignore */
      }
    }
  }
  console.log("[worker] shutting down.");
  process.exit(0);
}

void main();
