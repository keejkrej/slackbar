"use client";
import { useEffect, useRef, useState } from "react";
import type { TaskStatus, User } from "@slackbar/shared";
import type { ArtifactView, TaskEventView, TaskView } from "@/lib/types";
import { cn } from "@/lib/format";
import { Avatar } from "./Avatar";
import { DiffViewer } from "./DiffViewer";
import { Markdown } from "./Markdown";
import { StatusPill } from "./StatusPill";

function labelFor(ev: TaskEventView): string | null {
  const p = (ev.payload ?? {}) as Record<string, unknown>;
  switch (ev.type) {
    case "session.started":
      return "eve picked up the task";
    case "reasoning.completed":
      return `💭 ${String(p.reasoning ?? "").slice(0, 120)}`;
    case "actions.requested":
      return "→ called run_coding_task";
    case "runner.log":
      return `· ${String(p.message ?? "")}`;
    case "action.result":
      return "✓ eve returned results";
    case "message.completed":
      return "✎ wrote summary";
    case "turn.failed":
    case "session.failed":
      return `✗ ${String(p.message ?? "failed")}`;
    default:
      return null;
  }
}

const isTerminal = (s: TaskStatus) => s === "succeeded" || s === "failed";

export function TaskCard({
  taskId,
  agent,
  initial,
}: {
  taskId: string;
  agent: User;
  initial: TaskView | null;
}) {
  const [status, setStatus] = useState<TaskStatus>(initial?.status ?? "queued");
  const [events, setEvents] = useState<TaskEventView[]>(initial?.events ?? []);
  const [summary, setSummary] = useState<string | undefined>(initial?.summary);
  const [error, setError] = useState<string | undefined>(initial?.error);
  const [artifacts, setArtifacts] = useState<ArtifactView[]>(initial?.artifacts ?? []);
  const lastSeq = useRef<number>(initial?.events.at(-1)?.seq ?? 0);

  useEffect(() => {
    if (initial && isTerminal(initial.status)) return; // already complete; nothing to stream

    const es = new EventSource(`/api/tasks/${taskId}/stream?since=${lastSeq.current}`);

    es.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data) as TaskEventView;
        if (ev.seq <= lastSeq.current) return;
        lastSeq.current = ev.seq;
        setEvents((prev) => [...prev, ev]);
        if (ev.type === "session.started" || ev.type === "turn.started") setStatus("running");
      } catch {
        /* ignore */
      }
    };

    es.addEventListener("done", (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data) as { status: TaskStatus; summary?: string; error?: string };
        setStatus(d.status);
        if (d.summary) setSummary(d.summary);
        if (d.error) setError(d.error);
      } catch {
        /* ignore */
      }
      // Fetch the finalized view to pick up artifacts (diff + screenshot).
      fetch(`/api/tasks/${taskId}`)
        .then((r) => r.json())
        .then((data: { task?: TaskView }) => {
          if (data.task) {
            setArtifacts(data.task.artifacts);
            setSummary(data.task.summary);
            setStatus(data.task.status);
            setError(data.task.error);
          }
        })
        .catch(() => {});
      es.close();
    });

    es.onerror = () => {
      // EventSource auto-reconnects; if the task already finished, stop.
      if (isTerminal(status)) es.close();
    };

    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const screenshot = artifacts.find((a) => a.kind === "image");
  const diff = artifacts.find((a) => a.kind === "diff");
  const timeline = events.map((e) => ({ ...e, label: labelFor(e) })).filter((e) => e.label);
  const done = isTerminal(status);

  return (
    <div className="rounded-xl border border-[var(--primary)]/25 bg-[var(--card)] shadow-sm">
      <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
        <Avatar user={agent} size="sm" />
        <div className="flex-1">
          <div className="text-sm font-semibold">{agent.name}</div>
          <div className="text-xs text-[var(--muted-foreground)]">async coding task</div>
        </div>
        <StatusPill status={status} mode={initial?.mode} />
      </div>

      <div className="space-y-4 px-4 py-3">
        {/* live timeline */}
        {(!done || timeline.length > 0) && (
          <ol className="space-y-1.5">
            {timeline.map((e) => (
              <li key={e.seq} className="flex items-start gap-2 text-sm text-[var(--muted-foreground)]">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--border)]" />
                <span className="font-mono text-xs leading-relaxed">{e.label}</span>
              </li>
            ))}
            {!done && (
              <li className="flex items-center gap-2 text-sm text-[var(--warning)]">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-[var(--warning)] border-t-transparent" />
                <span className="text-xs">working…</span>
              </li>
            )}
          </ol>
        )}

        {/* result */}
        {summary && (
          <div className={cn("rounded-lg p-3", status === "failed" ? "bg-[var(--danger)]/8" : "bg-[var(--muted)]/40")}>
            <Markdown className="text-sm">{summary}</Markdown>
          </div>
        )}
        {error && !summary && <p className="text-sm text-[var(--danger)]">{error}</p>}

        {screenshot && (
          <figure className="overflow-hidden rounded-lg border border-[var(--border)]">
            <img src={screenshot.url} alt={screenshot.title} className="w-full" />
            <figcaption className="bg-[var(--muted)]/40 px-3 py-1.5 text-xs text-[var(--muted-foreground)]">
              📸 {screenshot.title}
            </figcaption>
          </figure>
        )}

        {diff?.diff && <DiffViewer diff={diff.diff} changedFiles={diff.changedFiles} />}
      </div>
    </div>
  );
}
