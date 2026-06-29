import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveMode } from "@slackbar/shared";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Avatar } from "@/components/Avatar";
import { Markdown } from "@/components/Markdown";
import { PostCard } from "@/components/PostCard";
import { RelativeTime } from "@/components/RelativeTime";
import { ReplyBox } from "@/components/ReplyBox";
import { Shell } from "@/components/Shell";
import { TaskCard } from "@/components/TaskCard";
import { countQueuedAndRunning, getThread, listAgents, listGroups, listHumans } from "@/lib/repo";
import { currentUser } from "@/lib/session";
import type { CommentView } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const thread = getThread(id);
  if (!thread) notFound();
  const me = await currentUser();

  return (
    <Shell
      me={me}
      humans={listHumans()}
      groups={listGroups()}
      agents={listAgents()}
      mode={resolveMode()}
      activeCount={countQueuedAndRunning()}
      nav="feed"
    >
      <AutoRefresh />
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
        <ArrowLeft className="h-4 w-4" /> Back to feed
      </Link>

      <PostCard post={thread.post} />

      <div className="space-y-3 pl-2 sm:pl-6">
        {thread.comments.map((c) => (
          <CommentNode key={c.id} comment={c} />
        ))}
      </div>

      <ReplyBox postId={thread.post.id} me={me} />
    </Shell>
  );
}

function CommentNode({ comment }: { comment: CommentView }) {
  // Agent replies render as a live task card; human replies render normally.
  if (comment.taskId && comment.author.kind === "agent") {
    return <TaskCard taskId={comment.taskId} agent={comment.author} initial={comment.task ?? null} />;
  }
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
      <div className="flex items-center gap-2">
        <Avatar user={comment.author} size="sm" />
        <span className="text-sm font-semibold">{comment.author.name}</span>
        <span className="text-xs text-[var(--muted-foreground)]">
          @{comment.author.handle} · <RelativeTime ts={comment.createdAt} />
        </span>
      </div>
      <div className="mt-2 pl-9">
        <Markdown className="text-sm">{comment.body}</Markdown>
      </div>
    </div>
  );
}
