// EveProxySession — drives a real eve runtime over its documented HTTP API
// (POST /eve/v1/session → x-eve-session-id header; GET /eve/v1/session/:id/stream
// → NDJSON). Used in LIVE mode. The eve agent's run_coding_task tool does the
// actual coding; this just relays eve's stream events through the common seam.
import { EVE_SESSION_ID_HEADER, eveAgentUrl } from "@slackbar/shared";
import type { EveRunInput, EveSession, EveStreamEvent, TaskMode } from "@slackbar/shared";

async function* readNdjson(stream: ReadableStream<Uint8Array>): AsyncIterable<EveStreamEvent> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let nl: number;
      // LF-delimited framing only.
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try {
          yield JSON.parse(line) as EveStreamEvent;
        } catch {
          /* ignore non-JSON keepalive lines */
        }
      }
    }
    const tail = buf.trim();
    if (tail) {
      try {
        yield JSON.parse(tail) as EveStreamEvent;
      } catch {
        /* ignore */
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export class EveProxySession implements EveSession {
  readonly mode: TaskMode = "live";

  async *run(input: EveRunInput): AsyncIterable<EveStreamEvent> {
    const base = eveAgentUrl();
    const { context } = input;

    const start = await fetch(`${base}/eve/v1/session`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: input.message,
        clientContext: {
          repo: context.repo,
          attachments: context.attachments.map((a) => ({ name: a.name, path: a.path, url: a.url })),
          githubIssue: context.githubIssue ?? null,
          requester: context.requester ?? null,
        },
      }),
    });
    if (!start.ok) {
      throw new Error(`eve session POST failed: ${start.status} ${await start.text().catch(() => "")}`);
    }
    const sessionId = start.headers.get(EVE_SESSION_ID_HEADER) ?? `eve_${input.taskId}`;

    const streamRes = await fetch(`${base}/eve/v1/session/${encodeURIComponent(sessionId)}/stream`);
    if (!streamRes.ok || !streamRes.body) {
      throw new Error(`eve stream GET failed: ${streamRes.status}`);
    }
    yield* readNdjson(streamRes.body);
  }
}
