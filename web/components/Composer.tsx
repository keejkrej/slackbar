"use client";
import { Github, Loader2, Paperclip, Send, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { User } from "@slackbar/shared";
import type { NewAttachment } from "@/lib/repo";
import { cn } from "@/lib/format";
import { Avatar } from "./Avatar";

const EXAMPLES = [
  "@eve the cart total comes out wrong when items are in the cart — can you investigate sandbox-repo and fix it?",
  "@eve fix the off-by-one bug in cartTotal() in sandbox-repo and run the tests",
];

export function Composer({
  me,
  users,
  groupSlug,
}: {
  me: User;
  users: User[];
  groupSlug: string;
}) {
  const router = useRouter();
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<NewAttachment[]>([]);
  const [caret, setCaret] = useState(0);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const before = text.slice(0, caret);
  const mentionMatch = /@([a-zA-Z0-9_-]*)$/.exec(before);
  const query = mentionMatch?.[1]?.toLowerCase() ?? null;
  const suggestions =
    query !== null
      ? users
          .filter((u) => u.handle.toLowerCase().startsWith(query) || u.name.toLowerCase().includes(query))
          .slice(0, 5)
      : [];

  function applyMention(u: User) {
    if (!mentionMatch) return;
    const start = before.length - mentionMatch[0].length;
    const next = `${text.slice(0, start)}@${u.handle} ${text.slice(caret)}`;
    setText(next);
    setCaret(start + u.handle.length + 2);
    requestAnimationFrame(() => taRef.current?.focus());
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        if (res.ok) {
          const data = (await res.json()) as NewAttachment;
          setAttachments((a) => [...a, data]);
        }
      }
    } finally {
      setUploading(false);
    }
  }

  function attachIssue() {
    const url = window.prompt("Paste a GitHub issue URL:");
    if (!url) return;
    setAttachments((a) => [
      ...a,
      { kind: "github_issue", name: url.replace(/^https?:\/\/(www\.)?github\.com\//, ""), url, meta: { url } },
    ]);
  }

  async function submit() {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: text, groupSlug, attachments }),
      });
      if (res.ok) {
        setText("");
        setAttachments([]);
        setCaret(0);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-sm">
      <div className="flex gap-3">
        <Avatar user={me} size="md" />
        <div className="relative flex-1">
          <textarea
            ref={taRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setCaret(e.target.selectionStart ?? e.target.value.length);
            }}
            onKeyUp={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
            onClick={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
            }}
            rows={3}
            placeholder="Share an update, or @mention eve to get coding work done…"
            className="w-full resize-none rounded-lg bg-transparent px-1 py-1 text-[15px] outline-none placeholder:text-[var(--muted-foreground)]"
          />

          {suggestions.length > 0 && (
            <div className="absolute z-20 mt-1 w-72 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card)] shadow-lg">
              {suggestions.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyMention(u);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[var(--muted)]"
                >
                  <Avatar user={u} size="sm" />
                  <span className="flex-1">
                    <span className="text-sm font-medium">{u.name}</span>{" "}
                    <span className="text-xs text-[var(--muted-foreground)]">@{u.handle}</span>
                  </span>
                  {u.kind === "agent" && (
                    <span className="rounded-full bg-[var(--primary)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--primary)]">
                      agent
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {attachments.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {attachments.map((a, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--muted)]/50 py-1 pl-2 pr-1 text-xs"
                >
                  {a.kind === "github_issue" ? <Github className="h-3.5 w-3.5" /> : <Paperclip className="h-3.5 w-3.5" />}
                  <span className="max-w-[16rem] truncate">{a.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((arr) => arr.filter((_, j) => j !== i))}
                    className="rounded-full p-0.5 hover:bg-[var(--border)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-[var(--border)] pt-2">
        <div className="flex items-center gap-1">
          <label className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)]">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
            <span className="hidden sm:inline">Attach</span>
            <input type="file" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
          </label>
          <button
            type="button"
            onClick={attachIssue}
            className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          >
            <Github className="h-4 w-4" />
            <span className="hidden sm:inline">GitHub issue</span>
          </button>
        </div>
        <button
          type="button"
          onClick={submit}
          disabled={!text.trim() || busy}
          className="flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3.5 py-1.5 text-sm font-medium text-[var(--primary-foreground)] disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Post
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
          <Sparkles className="h-3 w-3" /> try:
        </span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setText(ex);
              setCaret(ex.length);
              taRef.current?.focus();
            }}
            className={cn(
              "rounded-full border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--muted-foreground)]",
              "hover:border-[var(--primary)]/40 hover:text-[var(--foreground)]",
            )}
          >
            {ex.length > 52 ? `${ex.slice(0, 52)}…` : ex}
          </button>
        ))}
      </div>
    </div>
  );
}
