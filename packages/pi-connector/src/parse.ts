// Parser for pi's `--mode json` NDJSON event stream.
//
// Event vocabulary (pi's own — kept strictly inside this package):
//   session header line, agent_start, turn_start, message_start/update/end,
//   tool_execution_start/update/end, turn_end, agent_end.
// The final answer is the concatenation of `type:"text"` blocks in the last
// assistant message (message_end / agent_end). NDJSON is LF-delimited; we split
// on "\n" only (never a generic line reader) per pi's framing rules.

interface PiTextBlock {
  type: "text";
  text: string;
}
interface PiAssistantMessage {
  role: "assistant";
  content: Array<{ type: string; text?: string; thinking?: string; name?: string }>;
  stopReason?: string;
  errorMessage?: string;
}

export interface PiToolEvent {
  toolName: string;
  args?: unknown;
}

export interface PiParseResult {
  finalText: string;
  stopReason?: string;
  errored: boolean;
  errorMessage?: string;
  toolEvents: PiToolEvent[];
}

function isAssistant(msg: unknown): msg is PiAssistantMessage {
  return (
    typeof msg === "object" &&
    msg !== null &&
    (msg as { role?: string }).role === "assistant" &&
    Array.isArray((msg as { content?: unknown }).content)
  );
}

function textOf(msg: PiAssistantMessage): string {
  return msg.content
    .filter((b): b is PiTextBlock => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("")
    .trim();
}

export function parsePiNdjson(stdout: string): PiParseResult {
  const toolEvents: PiToolEvent[] = [];
  let lastAssistant: PiAssistantMessage | undefined;

  for (const rawLine of stdout.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    let ev: { type?: string; [k: string]: unknown };
    try {
      ev = JSON.parse(line);
    } catch {
      continue; // ignore non-JSON noise / partial lines
    }
    if (!ev || typeof ev.type !== "string") continue;

    switch (ev.type) {
      case "tool_execution_start": {
        const toolName = (ev as { toolName?: string }).toolName;
        if (typeof toolName === "string") {
          toolEvents.push({ toolName, args: (ev as { args?: unknown }).args });
        }
        break;
      }
      case "message_end": {
        const msg = (ev as { message?: unknown }).message;
        if (isAssistant(msg)) lastAssistant = msg;
        break;
      }
      case "turn_end": {
        const msg = (ev as { message?: unknown }).message;
        if (isAssistant(msg)) lastAssistant = msg;
        break;
      }
      case "agent_end": {
        const msgs = (ev as { messages?: unknown[] }).messages;
        if (Array.isArray(msgs)) {
          for (let i = msgs.length - 1; i >= 0; i--) {
            if (isAssistant(msgs[i])) {
              lastAssistant = msgs[i] as PiAssistantMessage;
              break;
            }
          }
        }
        break;
      }
      default:
        break;
    }
  }

  const stopReason = lastAssistant?.stopReason;
  const errored = stopReason === "error" || stopReason === "aborted";
  return {
    finalText: lastAssistant ? textOf(lastAssistant) : "",
    stopReason,
    errored,
    errorMessage: lastAssistant?.errorMessage,
    toolEvents,
  };
}

/** Human-readable one-liners for the task timeline, derived from tool calls. */
export function toolEventLogLines(events: PiToolEvent[]): string[] {
  return events.map((e) => {
    const a = e.args as Record<string, unknown> | undefined;
    const target =
      (a?.path as string) ||
      (a?.file as string) ||
      (a?.command as string) ||
      (a?.pattern as string) ||
      "";
    return target ? `${e.toolName}: ${String(target).slice(0, 80)}` : e.toolName;
  });
}
