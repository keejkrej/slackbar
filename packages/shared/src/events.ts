// ── The seam ────────────────────────────────────────────────────────────────
// Canonical mirror of Vercel eve's NDJSON session-stream vocabulary
// (`HandleMessageStreamEvent`, protocol stream version 16). Both EveSession
// implementations — the real-eve proxy and the in-process simulator — speak
// exactly this shape, so a single consumer (the worker) parses both identically.
//
// Shapes copied from eve@0.17.0 `dist/src/protocol/message.d.ts`. We mirror the
// types here (rather than importing from `eve`) so this package stays
// dependency-free and usable in DEMO mode without eve installed.

export const EVE_SESSION_ID_HEADER = "x-eve-session-id";
export const EVE_STREAM_VERSION = "16";
export const EVE_MESSAGE_STREAM_CONTENT_TYPE = "application/x-ndjson; charset=utf-8";

// ── Actions (what the model asks the runtime to do) ──────────────────────────
export interface RuntimeToolCallActionRequest {
  kind: "tool-call";
  callId: string;
  toolName: string;
  input: Record<string, unknown>;
}
export type RuntimeActionRequest =
  | RuntimeToolCallActionRequest
  | { kind: "load-skill"; callId: string; input: Record<string, unknown> }
  | { kind: string; callId: string; [k: string]: unknown };

export interface RuntimeToolResultActionResult {
  kind: "tool-result";
  callId: string;
  toolName: string;
  output: unknown;
  isError?: boolean;
}
export type RuntimeActionResult =
  | RuntimeToolResultActionResult
  | { kind: string; callId: string; [k: string]: unknown };

export type AssistantStepFinishReason =
  | "content-filter"
  | "error"
  | "length"
  | "other"
  | "stop"
  | "tool-calls";

export type ActionResultStatus = "completed" | "failed" | "rejected";

// ── Stream events ────────────────────────────────────────────────────────────
export interface SessionStartedStreamEvent {
  type: "session.started";
  data: { invocation?: unknown; runtime?: { agentId: string; agentName?: string; modelId: string } };
}
export interface TurnStartedStreamEvent {
  type: "turn.started";
  data: { sequence: number; turnId: string };
}
export interface MessageReceivedStreamEvent {
  type: "message.received";
  data: { message: string; sequence: number; turnId: string };
}
export interface StepStartedStreamEvent {
  type: "step.started";
  data: { sequence: number; stepIndex: number; turnId: string };
}
export interface ActionsRequestedStreamEvent {
  type: "actions.requested";
  data: { actions: readonly RuntimeActionRequest[]; sequence: number; stepIndex: number; turnId: string };
}
export interface ActionResultStreamEvent {
  type: "action.result";
  data: {
    result: RuntimeActionResult;
    error?: { code: string; message: string };
    sequence: number;
    stepIndex: number;
    status: ActionResultStatus;
    turnId: string;
  };
}
export interface MessageAppendedStreamEvent {
  type: "message.appended";
  data: { messageDelta: string; messageSoFar: string; sequence: number; stepIndex: number; turnId: string };
}
export interface MessageCompletedStreamEvent {
  type: "message.completed";
  data: {
    finishReason: AssistantStepFinishReason;
    message: string | null;
    sequence: number;
    stepIndex: number;
    turnId: string;
  };
}
export interface ReasoningAppendedStreamEvent {
  type: "reasoning.appended";
  data: { reasoningDelta: string; reasoningSoFar: string; sequence: number; stepIndex: number; turnId: string };
}
export interface ReasoningCompletedStreamEvent {
  type: "reasoning.completed";
  data: { reasoning: string; sequence: number; stepIndex: number; turnId: string };
}
export interface StepCompletedStreamEvent {
  type: "step.completed";
  data: {
    finishReason: AssistantStepFinishReason;
    sequence: number;
    stepIndex: number;
    turnId: string;
    usage?: { inputTokens?: number; outputTokens?: number };
  };
}
export interface StepFailedStreamEvent {
  type: "step.failed";
  data: { code: string; message: string; details?: unknown; sequence: number; stepIndex: number; turnId: string };
}
export interface ResultCompletedStreamEvent {
  type: "result.completed";
  data: { result: unknown; sequence: number; stepIndex: number; turnId: string };
}
export interface TurnCompletedStreamEvent {
  type: "turn.completed";
  data: { sequence: number; turnId: string };
}
export interface TurnFailedStreamEvent {
  type: "turn.failed";
  data: { code: string; message: string; details?: unknown; sequence: number; turnId: string };
}
export interface SessionCompletedStreamEvent {
  type: "session.completed";
  data: { sequence?: number };
}
export interface SessionFailedStreamEvent {
  type: "session.failed";
  data: { code?: string; message?: string; sequence?: number };
}
export interface SessionWaitingStreamEvent {
  type: "session.waiting";
  data: { sequence?: number };
}

export type EveStreamEvent =
  | SessionStartedStreamEvent
  | TurnStartedStreamEvent
  | MessageReceivedStreamEvent
  | StepStartedStreamEvent
  | ActionsRequestedStreamEvent
  | ActionResultStreamEvent
  | MessageAppendedStreamEvent
  | MessageCompletedStreamEvent
  | ReasoningAppendedStreamEvent
  | ReasoningCompletedStreamEvent
  | StepCompletedStreamEvent
  | StepFailedStreamEvent
  | ResultCompletedStreamEvent
  | TurnCompletedStreamEvent
  | TurnFailedStreamEvent
  | SessionCompletedStreamEvent
  | SessionFailedStreamEvent
  | SessionWaitingStreamEvent
  // Forward-compatible catch-all: ignore unknown event types rather than crash.
  | { type: string; data?: Record<string, unknown> };

export function eventSequence(ev: EveStreamEvent): number | undefined {
  const data = (ev as { data?: { sequence?: number } }).data;
  return data?.sequence;
}

export function isTerminalEvent(ev: EveStreamEvent): boolean {
  return (
    ev.type === "session.completed" ||
    ev.type === "session.failed" ||
    ev.type === "turn.failed"
  );
}

export function isFailureEvent(ev: EveStreamEvent): boolean {
  return ev.type === "session.failed" || ev.type === "turn.failed" || ev.type === "step.failed";
}
