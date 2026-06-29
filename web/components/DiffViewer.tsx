"use client";
import { useState } from "react";
import type { ChangedFile } from "@slackbar/shared";
import { cn } from "@/lib/format";

function lineClass(line: string): string {
  if (line.startsWith("@@")) return "text-[var(--primary)] bg-[var(--primary)]/5";
  if (line.startsWith("+") && !line.startsWith("+++")) return "text-[var(--success)] bg-[var(--success)]/8";
  if (line.startsWith("-") && !line.startsWith("---")) return "text-[var(--danger)] bg-[var(--danger)]/8";
  if (line.startsWith("diff ") || line.startsWith("index ") || line.startsWith("+++") || line.startsWith("---"))
    return "text-[var(--muted-foreground)]";
  return "text-[var(--foreground)]";
}

export function DiffViewer({ diff, changedFiles = [] }: { diff: string; changedFiles?: ChangedFile[] }) {
  const lines = diff.split("\n");
  const [open, setOpen] = useState(lines.length <= 60);
  const additions = changedFiles.reduce((s, f) => s + f.additions, 0);
  const deletions = changedFiles.reduce((s, f) => s + f.deletions, 0);

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card)]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-[var(--muted)]/40"
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          <span className="text-[var(--muted-foreground)]">{open ? "▾" : "▸"}</span>
          {changedFiles.length > 0
            ? `${changedFiles.length} file${changedFiles.length === 1 ? "" : "s"} changed`
            : "Diff"}
        </span>
        <span className="flex items-center gap-2 font-mono text-xs">
          <span className="text-[var(--success)]">+{additions}</span>
          <span className="text-[var(--danger)]">−{deletions}</span>
        </span>
      </button>

      {open && (
        <>
          {changedFiles.length > 0 && (
            <ul className="border-t border-[var(--border)] px-3 py-2 text-xs">
              {changedFiles.map((f) => (
                <li key={f.path} className="flex items-center justify-between py-0.5 font-mono">
                  <span className="truncate text-[var(--muted-foreground)]">
                    <span
                      className={cn(
                        "mr-2",
                        f.status === "added" && "text-[var(--success)]",
                        f.status === "deleted" && "text-[var(--danger)]",
                        f.status === "modified" && "text-[var(--warning)]",
                      )}
                    >
                      {f.status === "added" ? "A" : f.status === "deleted" ? "D" : "M"}
                    </span>
                    {f.path}
                  </span>
                  <span className="shrink-0 pl-3">
                    <span className="text-[var(--success)]">+{f.additions}</span>{" "}
                    <span className="text-[var(--danger)]">−{f.deletions}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <pre className="max-h-[28rem] overflow-auto border-t border-[var(--border)] bg-[var(--muted)]/30 p-3 text-xs leading-relaxed">
            <code className="font-mono">
              {lines.map((line, i) => (
                <div key={i} className={cn("whitespace-pre px-1", lineClass(line))}>
                  {line || " "}
                </div>
              ))}
            </code>
          </pre>
        </>
      )}
    </div>
  );
}
