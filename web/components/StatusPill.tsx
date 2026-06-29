import type { TaskMode, TaskStatus } from "@slackbar/shared";
import { cn } from "@/lib/format";

const MAP: Record<TaskStatus, { label: string; cls: string; dot: string }> = {
  queued: { label: "Queued", cls: "bg-[var(--muted)] text-[var(--muted-foreground)]", dot: "bg-[var(--muted-foreground)]" },
  running: { label: "Working", cls: "bg-[var(--warning)]/15 text-[var(--warning)]", dot: "bg-[var(--warning)] animate-pulse" },
  succeeded: { label: "Done", cls: "bg-[var(--success)]/15 text-[var(--success)]", dot: "bg-[var(--success)]" },
  failed: { label: "Failed", cls: "bg-[var(--danger)]/15 text-[var(--danger)]", dot: "bg-[var(--danger)]" },
};

export function StatusPill({ status, mode }: { status: TaskStatus; mode?: TaskMode }) {
  const s = MAP[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
      {s.label}
      {mode && <span className="opacity-60">· {mode}</span>}
    </span>
  );
}
