import type { User } from "@slackbar/shared";
import { cn } from "@/lib/format";

const SIZES = { sm: "h-7 w-7 text-sm", md: "h-9 w-9 text-base", lg: "h-12 w-12 text-xl" };

export function Avatar({ user, size = "md" }: { user: User; size?: keyof typeof SIZES }) {
  const isAgent = user.kind === "agent";
  const content = user.avatar || user.name.slice(0, 1).toUpperCase();
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full select-none",
        SIZES[size],
        isAgent
          ? "bg-[var(--primary)] text-[var(--primary-foreground)] ring-2 ring-[var(--primary)]/30"
          : "bg-[var(--accent)] text-[var(--foreground)]",
      )}
      title={`${user.name} (@${user.handle})`}
    >
      <span>{content}</span>
      {isAgent && (
        <span className="absolute -bottom-0.5 -right-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-[var(--success)] text-[8px] text-white ring-2 ring-[var(--card)]">
          ✓
        </span>
      )}
    </div>
  );
}
