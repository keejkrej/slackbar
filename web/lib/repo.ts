// Data-access layer. All SQL lives here. Returns view models from ./types.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import {
  repoPath,
  resolveMode,
  uploadsDir,
} from "@slackbar/shared";
import type { Artifact, AttachmentKind, TaskMode, TaskStatus, User } from "@slackbar/shared";
import { db } from "./db";
import { parseMentions, stripMentions } from "./mentions";
import type {
  ArtifactView,
  AttachmentView,
  CommentView,
  FeedPost,
  Group,
  TaskEventView,
  TaskView,
  ThreadView,
} from "./types";

const now = () => Date.now();
const id = () => randomUUID();

// ── row mappers ──────────────────────────────────────────────────────────────
type UserRow = {
  id: string;
  kind: string;
  handle: string;
  name: string;
  avatar: string;
  bio: string;
  title: string | null;
};
function toUser(r: UserRow): User {
  return {
    id: r.id,
    kind: r.kind as User["kind"],
    handle: r.handle,
    name: r.name,
    avatar: r.avatar,
    bio: r.bio,
    title: r.title ?? undefined,
  };
}

// ── users / groups ───────────────────────────────────────────────────────────
export function listGroups(): Group[] {
  return db().prepare("SELECT * FROM groups ORDER BY name").all() as Group[];
}
export function getGroupBySlug(slug: string): Group | undefined {
  return db().prepare("SELECT * FROM groups WHERE slug = ?").get(slug) as Group | undefined;
}
export function getUser(id: string): User | undefined {
  const r = db().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return r ? toUser(r) : undefined;
}
export function getUserByHandle(handle: string): User | undefined {
  const r = db().prepare("SELECT * FROM users WHERE handle = ?").get(handle.toLowerCase()) as UserRow | undefined;
  return r ? toUser(r) : undefined;
}
export function listAgents(): User[] {
  return (db().prepare("SELECT * FROM users WHERE kind = 'agent' ORDER BY name").all() as UserRow[]).map(toUser);
}
export function listHumans(): User[] {
  return (db().prepare("SELECT * FROM users WHERE kind = 'human' ORDER BY name").all() as UserRow[]).map(toUser);
}
export function mentionableUsers(): User[] {
  return (db().prepare("SELECT * FROM users ORDER BY kind DESC, name").all() as UserRow[]).map(toUser);
}

// ── attachments / mentions helpers ───────────────────────────────────────────
function attachmentsFor(col: "post_id" | "comment_id", val: string): AttachmentView[] {
  const rows = db()
    .prepare(`SELECT * FROM attachments WHERE ${col} = ? ORDER BY created_at`)
    .all(val) as Array<{ id: string; kind: string; name: string; url: string; mime: string | null; meta: string | null }>;
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind as AttachmentKind,
    name: r.name,
    url: r.url,
    mime: r.mime ?? undefined,
    meta: r.meta ? (JSON.parse(r.meta) as Record<string, unknown>) : undefined,
  }));
}

function mentionedAgentsForPost(postId: string): User[] {
  const rows = db()
    .prepare(
      `SELECT u.* FROM mentions m JOIN users u ON u.id = m.agent_id WHERE m.post_id = ? AND u.kind = 'agent'`,
    )
    .all(postId) as UserRow[];
  return rows.map(toUser);
}

// ── feed / posts ─────────────────────────────────────────────────────────────
type PostRow = { id: string; group_id: string; author_id: string; body: string; created_at: number };

function toFeedPost(p: PostRow): FeedPost {
  const author = getUser(p.author_id)!;
  const group = db().prepare("SELECT * FROM groups WHERE id = ?").get(p.group_id) as Group;
  const commentCount = (
    db().prepare("SELECT COUNT(*) c FROM comments WHERE post_id = ?").get(p.id) as { c: number }
  ).c;
  const reactionCount = (
    db().prepare("SELECT COUNT(*) c FROM reactions WHERE post_id = ?").get(p.id) as { c: number }
  ).c;
  const tasks = db()
    .prepare("SELECT id, status FROM tasks WHERE post_id = ? ORDER BY created_at")
    .all(p.id) as { id: string; status: TaskStatus }[];
  return {
    id: p.id,
    author,
    group,
    body: p.body,
    createdAt: p.created_at,
    attachments: attachmentsFor("post_id", p.id),
    mentionedAgents: mentionedAgentsForPost(p.id),
    commentCount,
    reactionCount,
    tasks,
  };
}

export function getFeed(groupSlug?: string): FeedPost[] {
  let rows: PostRow[];
  if (groupSlug) {
    const g = getGroupBySlug(groupSlug);
    if (!g) return [];
    rows = db().prepare("SELECT * FROM posts WHERE group_id = ? ORDER BY created_at DESC").all(g.id) as PostRow[];
  } else {
    rows = db().prepare("SELECT * FROM posts ORDER BY created_at DESC").all() as PostRow[];
  }
  return rows.map(toFeedPost);
}

export function getPost(postId: string): FeedPost | null {
  const p = db().prepare("SELECT * FROM posts WHERE id = ?").get(postId) as PostRow | undefined;
  return p ? toFeedPost(p) : null;
}

// ── tasks (views) ────────────────────────────────────────────────────────────
type TaskRow = {
  id: string;
  post_id: string;
  comment_id: string | null;
  agent_id: string;
  requester_id: string | null;
  status: TaskStatus;
  mode: TaskMode;
  prompt: string;
  repo: string;
  session_id: string | null;
  result_summary: string | null;
  error: string | null;
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
};

function artifactsForTask(taskId: string): ArtifactView[] {
  const rows = db()
    .prepare("SELECT * FROM task_artifacts WHERE task_id = ? ORDER BY created_at")
    .all(taskId) as Array<{
    id: string;
    kind: string;
    title: string;
    url: string;
    mime: string | null;
    additions: number | null;
    deletions: number | null;
    diff: string | null;
    changed_files: string | null;
    created_at: number;
  }>;
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind as Artifact["kind"],
    title: r.title,
    url: r.url,
    mime: r.mime ?? undefined,
    additions: r.additions ?? undefined,
    deletions: r.deletions ?? undefined,
    diff: r.diff ?? undefined,
    changedFiles: r.changed_files ? JSON.parse(r.changed_files) : undefined,
    createdAt: r.created_at,
  }));
}

export function getTaskEventsSince(taskId: string, sinceSeq: number): TaskEventView[] {
  const rows = db()
    .prepare("SELECT seq, type, payload, created_at FROM task_events WHERE task_id = ? AND seq > ? ORDER BY seq")
    .all(taskId, sinceSeq) as Array<{ seq: number; type: string; payload: string | null; created_at: number }>;
  return rows.map((r) => ({
    seq: r.seq,
    type: r.type,
    payload: r.payload ? (JSON.parse(r.payload) as Record<string, unknown>) : null,
    createdAt: r.created_at,
  }));
}

function toTaskView(t: TaskRow): TaskView {
  return {
    id: t.id,
    postId: t.post_id,
    status: t.status,
    mode: t.mode,
    prompt: t.prompt,
    repo: t.repo,
    agentId: t.agent_id,
    requesterId: t.requester_id ?? undefined,
    summary: t.result_summary ?? undefined,
    error: t.error ?? undefined,
    createdAt: t.created_at,
    startedAt: t.started_at ?? undefined,
    finishedAt: t.finished_at ?? undefined,
    artifacts: artifactsForTask(t.id),
    events: getTaskEventsSince(t.id, 0),
  };
}

export function getTaskView(taskId: string): TaskView | null {
  const t = db().prepare("SELECT * FROM tasks WHERE id = ?").get(taskId) as TaskRow | undefined;
  return t ? toTaskView(t) : null;
}

export function getTaskRow(taskId: string): TaskRow | undefined {
  return db().prepare("SELECT * FROM tasks WHERE id = ?").get(taskId) as TaskRow | undefined;
}

export function listTasks(): TaskView[] {
  const rows = db().prepare("SELECT * FROM tasks ORDER BY created_at DESC").all() as TaskRow[];
  return rows.map(toTaskView);
}

// ── thread ───────────────────────────────────────────────────────────────────
type CommentRow = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  task_id: string | null;
  created_at: number;
};
function toCommentView(c: CommentRow): CommentView {
  return {
    id: c.id,
    author: getUser(c.author_id)!,
    body: c.body,
    createdAt: c.created_at,
    taskId: c.task_id ?? undefined,
    task: c.task_id ? getTaskView(c.task_id) : null,
  };
}
export function getThread(postId: string): ThreadView | null {
  const post = getPost(postId);
  if (!post) return null;
  const rows = db().prepare("SELECT * FROM comments WHERE post_id = ? ORDER BY created_at").all(postId) as CommentRow[];
  return { post, comments: rows.map(toCommentView) };
}

// ── create post / comment (+ enqueue agent tasks) ────────────────────────────
export interface NewAttachment {
  kind: AttachmentKind;
  name: string;
  url: string;
  path?: string;
  mime?: string;
  meta?: Record<string, unknown>;
}
export interface CreatePostInput {
  groupSlug: string;
  authorId: string;
  body: string;
  attachments?: NewAttachment[];
}

function insertAttachment(target: { postId?: string; commentId?: string }, a: NewAttachment): void {
  db()
    .prepare(
      `INSERT INTO attachments (id, post_id, comment_id, kind, name, url, path, mime, meta, created_at)
       VALUES (@id, @post_id, @comment_id, @kind, @name, @url, @path, @mime, @meta, @created_at)`,
    )
    .run({
      id: id(),
      post_id: target.postId ?? null,
      comment_id: target.commentId ?? null,
      kind: a.kind,
      name: a.name,
      url: a.url,
      path: a.path ?? null,
      mime: a.mime ?? null,
      meta: a.meta ? JSON.stringify(a.meta) : null,
      created_at: now(),
    });
}

/** Create a task + an agent placeholder comment for one @mentioned agent. */
function enqueueTask(opts: {
  postId: string;
  agent: User;
  requesterId: string;
  prompt: string;
}): string {
  const taskId = id();
  const commentId = id();
  const t = now();
  const mode = resolveMode();
  const repo = repoPath();

  db()
    .prepare(
      `INSERT INTO tasks (id, post_id, comment_id, agent_id, requester_id, status, mode, prompt, repo, created_at)
       VALUES (@id, @post_id, @comment_id, @agent_id, @requester_id, 'queued', @mode, @prompt, @repo, @created_at)`,
    )
    .run({
      id: taskId,
      post_id: opts.postId,
      comment_id: commentId,
      agent_id: opts.agent.id,
      requester_id: opts.requesterId,
      mode,
      prompt: opts.prompt,
      repo,
      created_at: t,
    });

  db()
    .prepare(
      `INSERT INTO comments (id, post_id, author_id, body, task_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(commentId, opts.postId, opts.agent.id, "", taskId, t);

  db()
    .prepare(
      `INSERT INTO mentions (id, post_id, agent_id, task_id, created_at) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(id(), opts.postId, opts.agent.id, taskId, t);

  return taskId;
}

export interface CreateResult {
  postId: string;
  taskIds: string[];
}

export function createPost(input: CreatePostInput): CreateResult {
  const group = getGroupBySlug(input.groupSlug);
  if (!group) throw new Error(`unknown group: ${input.groupSlug}`);

  const postId = id();
  const t = now();
  const tx = db().transaction(() => {
    db()
      .prepare("INSERT INTO posts (id, group_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(postId, group.id, input.authorId, input.body, t);

    for (const a of input.attachments ?? []) insertAttachment({ postId }, a);

    // Resolve @mentions → agents get tasks, humans get a plain mention row.
    const handles = parseMentions(input.body);
    const agents: User[] = [];
    for (const h of handles) {
      const u = getUserByHandle(h);
      if (!u) continue;
      if (u.kind === "agent") agents.push(u);
      else db().prepare("INSERT INTO mentions (id, post_id, agent_id, created_at) VALUES (?, ?, ?, ?)").run(id(), postId, u.id, t);
    }

    const prompt = buildPrompt(input.body, agents.map((a) => a.handle), input.attachments ?? []);
    const taskIds: string[] = [];
    for (const agent of agents) {
      taskIds.push(enqueueTask({ postId, agent, requesterId: input.authorId, prompt }));
    }
    return taskIds;
  });

  const taskIds = tx();
  return { postId, taskIds };
}

export interface CreateCommentInput {
  postId: string;
  authorId: string;
  body: string;
}
/** Add a human reply to a thread; @mentioning an agent enqueues a task on the post. */
export function createComment(input: CreateCommentInput): { commentId: string; taskIds: string[] } {
  const post = db().prepare("SELECT id FROM posts WHERE id = ?").get(input.postId) as { id: string } | undefined;
  if (!post) throw new Error(`unknown post: ${input.postId}`);
  const commentId = id();
  const t = now();
  const tx = db().transaction(() => {
    db()
      .prepare("INSERT INTO comments (id, post_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(commentId, input.postId, input.authorId, input.body, t);

    const handles = parseMentions(input.body);
    const agents: User[] = [];
    for (const h of handles) {
      const u = getUserByHandle(h);
      if (u?.kind === "agent") agents.push(u);
    }
    const prompt = buildPrompt(input.body, agents.map((a) => a.handle), []);
    const taskIds = agents.map((agent) =>
      enqueueTask({ postId: input.postId, agent, requesterId: input.authorId, prompt }),
    );
    return taskIds;
  });
  return { commentId, taskIds: tx() };
}

function buildPrompt(body: string, agentHandles: string[], attachments: NewAttachment[]): string {
  let prompt = stripMentions(body, agentHandles);
  const issue = attachments.find((a) => a.kind === "github_issue");
  if (issue) {
    const url = (issue.meta?.url as string) ?? issue.url;
    prompt += `\n\nGitHub issue: ${url}`;
  }
  const imgs = attachments.filter((a) => a.kind === "image");
  if (imgs.length) prompt += `\n\n(${imgs.length} screenshot${imgs.length === 1 ? "" : "s"} attached.)`;
  return prompt.trim() || "Please take a look at this.";
}

// ── worker-facing task ops ───────────────────────────────────────────────────
export function claimNextQueuedTask(): TaskRow | undefined {
  const claim = db().transaction(() => {
    const t = db()
      .prepare("SELECT * FROM tasks WHERE status = 'queued' ORDER BY created_at LIMIT 1")
      .get() as TaskRow | undefined;
    if (!t) return undefined;
    db().prepare("UPDATE tasks SET status = 'running', started_at = ? WHERE id = ?").run(now(), t.id);
    return { ...t, status: "running" as TaskStatus, started_at: now() };
  });
  return claim();
}

export interface TaskContext {
  prompt: string;
  repo: string;
  requester?: User;
  attachmentPaths: string[];
  contextText?: string;
}
export function getTaskContext(taskId: string): TaskContext | undefined {
  const t = getTaskRow(taskId);
  if (!t) return undefined;
  const atts = db()
    .prepare("SELECT kind, path, name, meta FROM attachments WHERE post_id = ?")
    .all(t.post_id) as Array<{ kind: string; path: string | null; name: string; meta: string | null }>;
  const attachmentPaths = atts
    .filter((a) => a.kind === "image" || a.kind === "file")
    .map((a) => a.path)
    .filter((p): p is string => !!p)
    .map((p) => (p.startsWith("/") ? p : resolve(uploadsDir(), p)));
  const issue = atts.find((a) => a.kind === "github_issue");
  const contextText = issue?.meta
    ? `GitHub issue context: ${JSON.stringify(JSON.parse(issue.meta))}`
    : undefined;
  return {
    prompt: t.prompt,
    repo: t.repo,
    requester: t.requester_id ? getUser(t.requester_id) : undefined,
    attachmentPaths,
    contextText,
  };
}

export function setTaskSession(taskId: string, sessionId: string): void {
  db().prepare("UPDATE tasks SET session_id = ? WHERE id = ?").run(sessionId, taskId);
}
export function markTaskSucceeded(taskId: string, summary: string): void {
  db()
    .prepare("UPDATE tasks SET status = 'succeeded', result_summary = ?, finished_at = ? WHERE id = ?")
    .run(summary, now(), taskId);
}
export function markTaskFailed(taskId: string, error: string): void {
  db().prepare("UPDATE tasks SET status = 'failed', error = ?, finished_at = ? WHERE id = ?").run(error, now(), taskId);
}

export function updateCommentBody(commentId: string, body: string): void {
  db().prepare("UPDATE comments SET body = ? WHERE id = ?").run(body, commentId);
}
export function getTaskCommentId(taskId: string): string | undefined {
  const r = db().prepare("SELECT comment_id FROM tasks WHERE id = ?").get(taskId) as { comment_id: string | null } | undefined;
  return r?.comment_id ?? undefined;
}

/** Append an eve stream event to the task log; returns the assigned monotonic seq. */
export function appendTaskEvent(
  taskId: string,
  ev: { type: string; seq?: number; turnId?: string; stepIndex?: number; payload?: unknown },
): number {
  const row = db().prepare("SELECT MAX(seq) m FROM task_events WHERE task_id = ?").get(taskId) as { m: number | null };
  const seq = ev.seq ?? (row.m ?? 0) + 1;
  db()
    .prepare(
      `INSERT INTO task_events (task_id, seq, turn_id, step_index, type, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(taskId, seq, ev.turnId ?? null, ev.stepIndex ?? null, ev.type, ev.payload ? JSON.stringify(ev.payload) : null, now());
  return seq;
}

export function addArtifact(taskId: string, a: Artifact): void {
  db()
    .prepare(
      `INSERT INTO task_artifacts (id, task_id, kind, title, url, path, mime, additions, deletions, diff, changed_files, created_at)
       VALUES (@id, @task_id, @kind, @title, @url, @path, @mime, @additions, @deletions, @diff, @changed_files, @created_at)`,
    )
    .run({
      id: id(),
      task_id: taskId,
      kind: a.kind,
      title: a.title,
      url: a.url,
      path: a.path ?? null,
      mime: a.mime ?? null,
      additions: a.additions ?? null,
      deletions: a.deletions ?? null,
      diff: a.diff ?? null,
      changed_files: a.changedFiles ? JSON.stringify(a.changedFiles) : null,
      created_at: now(),
    });
}

export function addNotification(userId: string, taskId: string, type: string, body: string): void {
  db()
    .prepare("INSERT INTO notifications (id, user_id, task_id, type, body, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id(), userId, taskId, type, body, now());
}

export function addReaction(target: { postId?: string; commentId?: string }, userId: string, emoji: string): void {
  db()
    .prepare("INSERT INTO reactions (id, post_id, comment_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id(), target.postId ?? null, target.commentId ?? null, userId, emoji, now());
}

export function countQueuedAndRunning(): number {
  return (
    db().prepare("SELECT COUNT(*) c FROM tasks WHERE status IN ('queued','running')").get() as { c: number }
  ).c;
}
