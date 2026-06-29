import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveMode } from "@slackbar/shared";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/PostCard";
import { RelativeTime } from "@/components/RelativeTime";
import { Shell } from "@/components/Shell";
import { StatusPill } from "@/components/StatusPill";
import {
  countQueuedAndRunning,
  getFeed,
  getUserByHandle,
  listAgents,
  listGroups,
  listHumans,
  listTasks,
} from "@/lib/repo";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const user = getUserByHandle(handle);
  if (!user) notFound();
  const me = await currentUser();

  const posts = getFeed().filter((p) => p.author.id === user.id);
  const tasks = listTasks().filter((t) => t.agentId === user.id);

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
      <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
        <div className="flex items-center gap-4">
          <Avatar user={user} size="lg" />
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold">
              {user.name}
              {user.kind === "agent" && (
                <span className="rounded-full bg-[var(--primary)]/15 px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
                  AI agent
                </span>
              )}
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              @{user.handle}
              {user.title ? ` · ${user.title}` : ""}
            </p>
          </div>
        </div>
        {user.bio && <p className="mt-3 text-sm">{user.bio}</p>}
      </div>

      {user.kind === "agent" ? (
        <>
          <h2 className="px-1 pt-2 text-sm font-semibold text-[var(--muted-foreground)]">Recent work</h2>
          {tasks.length === 0 && <p className="px-1 text-sm text-[var(--muted-foreground)]">No tasks yet.</p>}
          {tasks.map((t) => (
            <Link
              key={t.id}
              href={`/t/${t.postId}`}
              className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 hover:border-[var(--primary)]/40"
            >
              <StatusPill status={t.status} mode={t.mode} />
              <span className="line-clamp-1 flex-1 text-sm">{t.prompt}</span>
              <span className="text-xs text-[var(--muted-foreground)]">
                <RelativeTime ts={t.createdAt} />
              </span>
            </Link>
          ))}
        </>
      ) : (
        <>
          <h2 className="px-1 pt-2 text-sm font-semibold text-[var(--muted-foreground)]">Posts</h2>
          {posts.length === 0 && <p className="px-1 text-sm text-[var(--muted-foreground)]">No posts yet.</p>}
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </>
      )}
    </Shell>
  );
}
