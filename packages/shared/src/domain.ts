// Core domain types shared across the web app, the worker, the coding runner and
// the eve agent tool.

export type UserKind = "human" | "agent";
export type TaskStatus = "queued" | "running" | "succeeded" | "failed";
export type TaskMode = "live" | "demo";
export type AttachmentKind = "image" | "file" | "github_issue";
export type ArtifactKind = "diff" | "image" | "file" | "link";

export interface User {
  id: string;
  kind: UserKind;
  handle: string;
  name: string;
  avatar: string; // emoji or url
  bio: string;
  title?: string;
}

export interface GithubIssueRef {
  url: string;
  repo?: string;
  number?: number;
  title?: string;
  body?: string;
  labels?: string[];
}

export interface AttachmentRef {
  id: string;
  kind: AttachmentKind;
  name: string;
  url: string; // browser-facing relative url, e.g. /artifacts/... or /uploads/...
  path?: string; // absolute fs path (server-side only)
  mime?: string;
  meta?: Record<string, unknown>;
}

export interface ChangedFile {
  path: string;
  status: "added" | "modified" | "deleted";
  additions: number;
  deletions: number;
}

export interface Artifact {
  kind: ArtifactKind;
  title: string;
  url: string;
  path?: string;
  mime?: string;
  additions?: number;
  deletions?: number;
  /** For diff artifacts: the unified diff text (also persisted so the UI can render per-file). */
  diff?: string;
  changedFiles?: ChangedFile[];
}

// ── coding-runner contract ───────────────────────────────────────────────────
export interface RunCodingTaskInput {
  taskId: string;
  /** The instruction for eve (the human's post/comment, @-mention stripped, plus context). */
  prompt: string;
  /** Repo path eve should work in. A per-task working copy is made automatically. */
  repo: string;
  /** Absolute paths to image/file attachments to pass along via `@file`. */
  attachments?: string[];
  /** Extra context text (e.g. a GitHub issue body) written to a `@context.md` file. */
  contextText?: string;
  /** Restrict the toolset (defaults to the full coding toolset). */
  tools?: string[];
  /** Override the model (e.g. "anthropic/claude-sonnet-4.6"). */
  model?: string;
  /** Force stub/simulated execution regardless of key detection. */
  forceStub?: boolean;
}

export interface RunCodingTaskOutput {
  /** Human-facing markdown summary of what eve did. */
  summary: string;
  /** Unified git diff of eve's changes (may be empty). */
  diff: string;
  changedFiles: ChangedFile[];
  artifacts: Artifact[];
  /** The underlying session id (or a synthetic one for simulated runs). */
  sessionId: string;
  mode: "real" | "stub";
  /** Short progress/log lines surfaced in the task timeline. */
  logLines: string[];
}

// ── EveSession seam ──────────────────────────────────────────────────────────
import type { EveStreamEvent } from "./events";

/** Structured context derived from the @mention that spawned a task. */
export interface TaskContext {
  prompt: string;
  repo: string;
  attachments: AttachmentRef[];
  githubIssue?: GithubIssueRef;
  /** Display name/handle of the human who triggered the task. */
  requester?: string;
}

export interface EveRunInput {
  /** The natural-language message handed to the agent. */
  message: string;
  /** Structured context the simulator uses to drive the coding runner directly. */
  context: TaskContext;
  taskId: string;
  /** Force stub/simulated execution (demo/tests). */
  forceStub?: boolean;
}

/**
 * Both the real-eve proxy and the local simulator implement this. `run` starts a
 * durable agent turn and yields eve-shaped stream events until terminal.
 */
export interface EveSession {
  readonly mode: TaskMode;
  run(input: EveRunInput): AsyncIterable<EveStreamEvent>;
}
