// EveSimulatorSession — a faithful, in-process emulation of an eve session that
// emits exactly eve's NDJSON stream vocabulary while driving the coding runner
// directly. This is what powers DEMO mode (zero setup, no model keys), and it is
// honest precisely because a single consumer (the worker) parses its events the
// same way it parses the real-eve proxy stream.
import { randomUUID } from "node:crypto";
import { runCodingTask } from "@slackbar/coding-runner";
import type { EveRunInput, EveSession, EveStreamEvent, TaskMode } from "@slackbar/shared";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class EveSimulatorSession implements EveSession {
  readonly mode: TaskMode = "demo";

  async *run(input: EveRunInput): AsyncIterable<EveStreamEvent> {
    let seq = 0;
    const next = () => ++seq;
    const turnId = randomUUID();
    const callId = randomUUID();
    const { context } = input;

    yield {
      type: "session.started",
      data: { runtime: { agentId: "eve", agentName: "eve", modelId: "eve-simulated" } },
    };
    await sleep(120);
    yield { type: "turn.started", data: { sequence: next(), turnId } };
    yield { type: "message.received", data: { message: input.message, sequence: next(), turnId } };

    await sleep(200);
    yield { type: "step.started", data: { sequence: next(), stepIndex: 0, turnId } };
    yield {
      type: "reasoning.completed",
      data: {
        reasoning: `Reviewing the request and the repository at ${context.repo}. I'll make the change now.`,
        sequence: next(),
        stepIndex: 0,
        turnId,
      },
    };

    await sleep(250);
    yield {
      type: "actions.requested",
      data: {
        actions: [{ kind: "tool-call", callId, toolName: "run_coding_task", input: { prompt: context.prompt } }],
        sequence: next(),
        stepIndex: 0,
        turnId,
      },
    };

    try {
      const out = await runCodingTask({
        taskId: input.taskId,
        prompt: context.prompt,
        repo: context.repo,
        attachments: context.attachments.map((a) => a.path).filter((p): p is string => !!p),
        contextText: context.githubIssue ? `GitHub issue: ${JSON.stringify(context.githubIssue)}` : undefined,
        forceStub: input.forceStub,
      });

      await sleep(150);
      yield {
        type: "action.result",
        data: {
          result: { kind: "tool-result", callId, toolName: "run_coding_task", output: out },
          status: "completed",
          sequence: next(),
          stepIndex: 0,
          turnId,
        },
      };
      yield { type: "step.completed", data: { finishReason: "tool-calls", sequence: next(), stepIndex: 0, turnId } };

      await sleep(150);
      yield { type: "step.started", data: { sequence: next(), stepIndex: 1, turnId } };
      yield {
        type: "message.completed",
        data: { finishReason: "stop", message: out.summary, sequence: next(), stepIndex: 1, turnId },
      };
      yield { type: "step.completed", data: { finishReason: "stop", sequence: next(), stepIndex: 1, turnId } };
      yield { type: "turn.completed", data: { sequence: next(), turnId } };
      yield { type: "session.completed", data: { sequence: next() } };
    } catch (err) {
      yield {
        type: "turn.failed",
        data: { code: "pi_error", message: (err as Error).message, sequence: next(), turnId },
      };
      yield { type: "session.failed", data: { message: (err as Error).message, sequence: next() } };
    }
  }
}
