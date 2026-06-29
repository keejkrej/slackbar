import { resolveMode } from "@slackbar/shared";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Composer } from "@/components/Composer";
import { PostCard } from "@/components/PostCard";
import { Shell } from "@/components/Shell";
import {
  countQueuedAndRunning,
  getFeed,
  getGroupBySlug,
  listAgents,
  listGroups,
  listHumans,
  mentionableUsers,
} from "@/lib/repo";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const { group } = await searchParams;
  const me = await currentUser();
  const groups = listGroups();
  const activeGroup = getGroupBySlug(group ?? "engineering") ?? groups[0];
  const posts = getFeed(activeGroup?.slug);

  return (
    <Shell
      me={me}
      humans={listHumans()}
      groups={groups}
      agents={listAgents()}
      mode={resolveMode()}
      activeCount={countQueuedAndRunning()}
      nav="feed"
    >
      <AutoRefresh />
      <Composer me={me} users={mentionableUsers()} groupSlug={activeGroup?.slug ?? "engineering"} />

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-10 text-center text-[var(--muted-foreground)]">
          <p className="text-lg">No posts yet.</p>
          <p className="mt-1 text-sm">
            Tag <span className="font-medium text-[var(--primary)]">@eve</span> above with a bug or task to get started.
          </p>
        </div>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} />)
      )}
    </Shell>
  );
}
