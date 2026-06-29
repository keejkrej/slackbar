// View models returned by the data layer to server components, API routes and
// (as `import type`) client components. Safe to import from client code — these
// are erased at build time.
import type { Artifact, AttachmentKind, TaskMode, TaskStatus, User } from "@slackbar/shared";

export interface Group {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface AttachmentView {
  id: string;
  kind: AttachmentKind;
  name: string;
  url: string;
  mime?: string;
  meta?: Record<string, unknown>;
}

export interface TaskEventView {
  seq: number;
  type: string;
  payload: Record<string, unknown> | null;
  createdAt: number;
}

export interface ArtifactView extends Artifact {
  id: string;
  createdAt: number;
}

export interface TaskView {
  id: string;
  postId: string;
  status: TaskStatus;
  mode: TaskMode;
  prompt: string;
  repo: string;
  agentId: string;
  requesterId?: string;
  summary?: string;
  error?: string;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  artifacts: ArtifactView[];
  events: TaskEventView[];
}

export interface CommentView {
  id: string;
  author: User;
  body: string;
  createdAt: number;
  taskId?: string;
  task?: TaskView | null;
}

export interface FeedPost {
  id: string;
  author: User;
  group: Group;
  body: string;
  createdAt: number;
  attachments: AttachmentView[];
  mentionedAgents: User[];
  commentCount: number;
  reactionCount: number;
  tasks: { id: string; status: TaskStatus }[];
}

export interface ThreadView {
  post: FeedPost;
  comments: CommentView[];
}
