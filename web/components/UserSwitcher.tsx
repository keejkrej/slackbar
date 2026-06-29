"use client";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { User } from "@slackbar/shared";
import { Avatar } from "./Avatar";

// No real auth in the MVP — switch which seeded human you're posting as.
export function UserSwitcher({ me, humans }: { me: User; humans: User[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function actAs(handle: string) {
    await fetch("/api/act-as", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ handle }),
    });
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] py-1 pl-1 pr-2 hover:bg-[var(--muted)]"
      >
        <Avatar user={me} size="sm" />
        <span className="hidden text-sm font-medium sm:inline">{me.name}</span>
        <ChevronDown className="h-4 w-4 text-[var(--muted-foreground)]" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card)] shadow-lg">
          <div className="px-3 py-1.5 text-xs text-[var(--muted-foreground)]">Act as…</div>
          {humans.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => actAs(u.handle)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[var(--muted)]"
            >
              <Avatar user={u} size="sm" />
              <span className="text-sm">{u.name}</span>
              {u.id === me.id && <span className="ml-auto text-xs text-[var(--primary)]">current</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
