// SSE endpoint for a task's live progress. Tails `task_events` by monotonic seq
// (the SQLite-as-bus), so it's correct across the worker/Next process boundary
// and supports reconnect/replay via Last-Event-ID. Closes once the task is
// terminal and all events have been flushed.
import { getTaskEventsSince, getTaskRow } from "@/lib/repo";

export const dynamic = "force-dynamic";

const enc = new TextEncoder();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const lastEventId = req.headers.get("last-event-id");
  let since = Number(lastEventId ?? url.searchParams.get("since") ?? "0") || 0;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      req.signal.addEventListener("abort", close);

      const send = (seq: number, data: unknown) => {
        controller.enqueue(enc.encode(`id: ${seq}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        let lastBeat = Date.now();
        for (;;) {
          if (closed || req.signal.aborted) break;

          const events = getTaskEventsSince(id, since);
          for (const ev of events) {
            send(ev.seq, { seq: ev.seq, type: ev.type, payload: ev.payload, createdAt: ev.createdAt });
            since = ev.seq;
          }

          const task = getTaskRow(id);
          const terminal = task && (task.status === "succeeded" || task.status === "failed");
          if (terminal) {
            // Flush any final events, then signal completion and close.
            const tail = getTaskEventsSince(id, since);
            for (const ev of tail) {
              send(ev.seq, { seq: ev.seq, type: ev.type, payload: ev.payload, createdAt: ev.createdAt });
              since = ev.seq;
            }
            controller.enqueue(
              enc.encode(
                `event: done\ndata: ${JSON.stringify({ status: task.status, summary: task.result_summary, error: task.error })}\n\n`,
              ),
            );
            break;
          }

          if (Date.now() - lastBeat > 15000) {
            controller.enqueue(enc.encode(`: ping\n\n`));
            lastBeat = Date.now();
          }
          await sleep(400);
        }
      } catch {
        /* client gone */
      } finally {
        close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
