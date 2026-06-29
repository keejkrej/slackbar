import { Github, MessageSquare, Paperclip } from "lucide-react";
import Link from "next/link";
import type { FeedPost } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Markdown } from "./Markdown";
import { RelativeTime } from "./RelativeTime";
import { StatusPill } from "./StatusPill";

export function PostCard({ post }: { post: FeedPost }) {
  const images = post.attachments.filter((a) => a.kind === "image");
  const others = post.attachments.filter((a) => a.kind !== "image");
  const lastTask = post.tasks.at(-1);

  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm">
      <header className="flex items-center gap-3">
        <Link href={`/u/${post.author.handle}`}>
          <Avatar user={post.author} />
        </Link>
        <div className="flex-1 leading-tight">
          <div className="flex items-center gap-1.5">
            <Link href={`/u/${post.author.handle}`} className="font-semibold hover:underline">
              {post.author.name}
            </Link>
            <span className="text-sm text-[var(--muted-foreground)]">@{post.author.handle}</span>
          </div>
          <div className="text-xs text-[var(--muted-foreground)]">
            in {post.group.name} · <RelativeTime ts={post.createdAt} />
          </div>
        </div>
        {lastTask && <StatusPill status={lastTask.status} />}
      </header>

      <div className="mt-3">
        <Markdown>{post.body}</Markdown>
      </div>

      {images.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {images.map((a) => (
            <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-[var(--border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt={a.name} className="h-32 w-full object-cover" />
            </a>
          ))}
        </div>
      )}
      {others.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {others.map((a) => (
            <a
              key={a.id}
              href={a.kind === "github_issue" ? ((a.meta?.url as string) ?? a.url) : a.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--muted)]/40 px-2.5 py-1 text-xs hover:border-[var(--primary)]/40"
            >
              {a.kind === "github_issue" ? <Github className="h-3.5 w-3.5" /> : <Paperclip className="h-3.5 w-3.5" />}
              <span className="max-w-[18rem] truncate">{a.name}</span>
            </a>
          ))}
        </div>
      )}

      <footer className="mt-3 flex items-center gap-4 border-t border-[var(--border)] pt-3 text-sm text-[var(--muted-foreground)]">
        <Link href={`/t/${post.id}`} className="flex items-center gap-1.5 hover:text-[var(--foreground)]">
          <MessageSquare className="h-4 w-4" />
          {post.commentCount > 0 ? `${post.commentCount} repl${post.commentCount === 1 ? "y" : "ies"}` : "Reply"}
        </Link>
        {post.mentionedAgents.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="flex -space-x-1.5">
              {post.mentionedAgents.map((a) => (
                <Avatar key={a.id} user={a} size="sm" />
              ))}
            </span>
            tagged {post.mentionedAgents.map((a) => `@${a.handle}`).join(", ")}
          </span>
        )}
        <Link href={`/t/${post.id}`} className="ml-auto text-[var(--primary)] hover:underline">
          View thread →
        </Link>
      </footer>
    </article>
  );
}
