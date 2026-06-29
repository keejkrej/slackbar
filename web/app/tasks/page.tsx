import Link from "next/link";
import { resolveMode } from "@slackbar/shared";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Avatar } from "@/components/Avatar";
import { RelativeTime } from "@/components/RelativeTime";
import { Shell } from "@/components/Shell";
import { StatusPill } from "@/components/StatusPill";
import { countQueuedAndRunning, getUser, listAgents, listGroups, listHumans, listTasks } from "@/lib/repo";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const me = await currentUser();
  const tasks = listTasks();
  const counts = {
    running: tasks.filter((t) => t.status === "running" || t.status === "queued").length,
    succeeded: tasks.filter((t) => t.status === "succeeded").length,
    failed: tasks.filter((t) => t.status === "failed").length,
  };

  return (
    <Shell
      me={me}
      humans={listHumans()}
      groups={listGroups()}
      agents={listAgents()}
      mode={resolveMode()}
      activeCount={countQueuedAndRunning()}
      nav="tasks"
    >
      <AutoRefresh />
      <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
        <h1 className="text-lg font-bold">Async work</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Every coding task your colleagues handed off — like a job board for AI work.
        </p>
        <div className="mt-3 flex gap-4 text-sm">
          <span className="text-[var(--warning)]">{counts.running} in progress</span>
          <span className="text-[var(--success)]">{counts.succeeded} done</span>
          <span className="text-[var(--danger)]">{counts.failed} failed</span>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-10 text-center text-[var(--muted-foreground)]">
          No tasks yet — tag <span className="text-[var(--primary)]">@eve</span> on a post.
        </div>
      ) : (
        tasks.map((t) => {
          const agent = getUser(t.agentId);
          const shot = t.artifacts.find((a) => a.kind === "image");
          return (
            <Link
              key={t.id}
              href={`/t/${t.postId}`}
              className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)]/40"
            >
              {agent && <Avatar user={agent} size="sm" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <StatusPill status={t.status} mode={t.mode} />
                  <span className="text-xs text-[var(--muted-foreground)]">
                    <RelativeTime ts={t.createdAt} />
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm">{t.prompt}</p>
              </div>
              {shot && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shot.url} alt="" className="hidden h-16 w-28 rounded-md border border-[var(--border)] object-cover sm:block" />
              )}
            </Link>
          );
        })
      )}
    </Shell>
  );
}
