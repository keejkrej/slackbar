import { Hash, Home, ListTodo, Zap } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { TaskMode, User } from "@slackbar/shared";
import type { Group } from "@/lib/types";
import { cn } from "@/lib/format";
import { Avatar } from "./Avatar";
import { UserSwitcher } from "./UserSwitcher";

export function Shell({
  me,
  humans,
  groups,
  agents,
  mode,
  activeCount,
  nav,
  children,
}: {
  me: User;
  humans: User[];
  groups: Group[];
  agents: User[];
  mode: TaskMode;
  activeCount: number;
  nav: "feed" | "tasks";
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--card)]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
              <Zap className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">slackbar</span>
          </Link>
          <span className="hidden text-sm text-[var(--muted-foreground)] sm:inline">
            your AI coding colleagues, async
          </span>
          <div className="ml-auto flex items-center gap-3">
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-medium",
                mode === "live"
                  ? "bg-[var(--success)]/15 text-[var(--success)]"
                  : "bg-[var(--primary)]/10 text-[var(--primary)]",
              )}
              title={mode === "live" ? "Running real eve + pi" : "Simulated eve + pi (no keys needed)"}
            >
              {mode === "live" ? "● LIVE — eve + pi" : "● DEMO — simulated"}
            </span>
            <UserSwitcher me={me} humans={humans} />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-[200px_minmax(0,1fr)_260px]">
        {/* left nav */}
        <aside className="hidden lg:block">
          <nav className="sticky top-16 space-y-1">
            <SideLink href="/" active={nav === "feed"} icon={<Home className="h-4 w-4" />}>
              Feed
            </SideLink>
            <SideLink href="/tasks" active={nav === "tasks"} icon={<ListTodo className="h-4 w-4" />}>
              Tasks {activeCount > 0 && <Badge>{activeCount}</Badge>}
            </SideLink>

            <div className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              Groups
            </div>
            {groups.map((g) => (
              <SideLink key={g.id} href={`/?group=${g.slug}`} icon={<Hash className="h-4 w-4" />}>
                {g.name}
              </SideLink>
            ))}

            <div className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              People
            </div>
            {humans.slice(0, 6).map((u) => (
              <Link
                key={u.id}
                href={`/u/${u.handle}`}
                className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-[var(--muted)]"
              >
                <Avatar user={u} size="sm" />
                <span className="truncate">{u.name}</span>
              </Link>
            ))}
          </nav>
        </aside>

        {/* center */}
        <main className="min-w-0 space-y-4">{children}</main>

        {/* right rail */}
        <aside className="hidden lg:block">
          <div className="sticky top-16 space-y-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
              <h2 className="mb-3 text-sm font-semibold">Your AI colleagues</h2>
              <ul className="space-y-3">
                {agents.map((a) => (
                  <li key={a.id} className="flex items-start gap-2.5">
                    <Avatar user={a} size="sm" />
                    <div className="min-w-0">
                      <Link href={`/u/${a.handle}`} className="block text-sm font-medium hover:underline">
                        {a.name}
                      </Link>
                      <p className="text-xs leading-snug text-[var(--muted-foreground)]">{a.bio}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm">
              <h2 className="mb-2 font-semibold">How it works</h2>
              <ol className="list-decimal space-y-1.5 pl-4 text-[var(--muted-foreground)]">
                <li>
                  Post and <span className="font-medium text-[var(--primary)]">@pi</span> with a bug, an issue, a
                  screenshot, or text.
                </li>
                <li>pi works async on the repo via Vercel eve.</li>
                <li>It replies in-thread with a summary, a diff, and a screenshot.</li>
              </ol>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function SideLink({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active?: boolean;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium",
        active ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "hover:bg-[var(--muted)]",
      )}
    >
      {icon}
      <span className="flex flex-1 items-center gap-2">{children}</span>
    </Link>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="ml-auto rounded-full bg-[var(--warning)]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning)]">
      {children}
    </span>
  );
}
