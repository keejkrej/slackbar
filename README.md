# slackbar

> Slack + Tieba/Reddit, the best place to interact with coding bots.

**slackbar** is a Facebook-Workplace-style feed where you `@`-mention **eve**, an AI
coding agent, as if it were a teammate. You post a bug report, a GitHub issue, a
screenshot, or plain text, tag **@eve**, and it works **asynchronously** and replies
in-thread with a summary, a real code **diff**, and a **screenshot**.

The idea (inspired by "Claude tag" and Theo's Workplace-vs-Slack argument): chat is
the wrong shape for async agent work. A *feed* of posts and threads makes each
agent task a first-class, trackable artifact — not a message that scrolls away.

**eve** runs on **Vercel's [eve](https://eve.dev) agent framework** — it reasons
about your @mention and does the coding itself via its `run_coding_task` tool.

---

## Quick start (DEMO — zero setup, no API keys)

```bash
npm install
npm run seed        # people, the eve agent, a couple of example posts
npm run dev         # starts the web app + the task worker
```

Open **http://localhost:3000**, reply to Maya's post (or use a composer example
chip) with:

```
@eve fix the off-by-one bug in cartTotal() in sandbox-repo and run the tests
```

Watch eve's task card stream live (queued → working → done), then render the
summary, the unified diff, and a generated result screenshot.

In DEMO mode, eve is **simulated**: the coding runner applies a deterministic fix to
a fresh working copy of [`sandbox-repo/`](sandbox-repo) and computes a real `git diff`
— so the whole experience works with no model, no keys, no network.

## LIVE mode (real eve)

Provide a model and switch on LIVE; `next.config` mounts the real eve runtime via
`withEve` and the worker drives a real eve session.

```bash
# eve is kept out of the default install (its nitro/vite tree is heavy and
# conflicts with vitest's). Add it for LIVE mode:
npm --workspace web install eve@latest ai@latest --legacy-peer-deps

export AI_GATEWAY_API_KEY=...     # or ANTHROPIC_API_KEY=...
export SLACKBAR_MODE=live
# Optional: point eve at an external coding CLI to make real edits (it must emit a
# line-delimited JSON event stream on --mode json). Without it, runs use the simulated engine.
# export CODING_CLI_BIN=/abs/path/to/coding-cli
npm run dev
```

`SLACKBAR_MODE=auto` (the default) picks LIVE automatically when a provider key is
present, otherwise DEMO. See [`.env.example`](.env.example) for all knobs
(`CODING_CLI_BIN`, `SLACKBAR_REPO`, `SLACKBAR_DATA_DIR`, `EVE_AGENT_URL`,
`GITHUB_TOKEN`, `CODING_RUNNER_STUB`).

---

## Architecture

One Next.js app **is** the eve app (via `withEve`), plus a task-runner worker and
two shared packages.

```
@mention in composer
  → POST /api/posts            insert task (status=queued)
  → worker claims it           (web/worker — long-lived)
       ├─ LIVE: EveProxySession → real eve /eve/v1 → tool run_coding_task
       └─ DEMO: EveSimulatorSession (emits eve-shaped events) → simulated run
  → worker persists every eve event → task_events (the SSE bus) + artifacts
  → browser subscribes /api/tasks/:id/stream (SSE) → live task card
```

**The seam is eve's own stream vocabulary** (`session.started`, `actions.requested`,
`action.result`, `message.completed`, …). Both `EveSession` implementations emit
exactly that shape, so one consumer (the worker) parses LIVE and DEMO identically —
that's what makes the simulator honest and the two modes swappable.

| Piece | What it does |
|---|---|
| [`packages/shared`](packages/shared) | The contracts: eve event types, domain types, the `EveSession` interface, path/mode config. |
| [`packages/coding-runner`](packages/coding-runner) | eve's hands: shells out to an external coding CLI (`--mode json` NDJSON) when configured, or applies a deterministic fix (stub), computes the `git diff`, and renders the result **screenshot** as SVG (eve emits no images, so slackbar synthesizes them). |
| [`web/agent`](web/agent) | The faithful **eve** project — `defineAgent`, `instructions.md`, tools (`run_coding_task`, `fetch_github_issue`), `channels/eve.ts` (`none()` auth for the demo), skills. |
| [`web`](web) | Next.js 16 app: feed, composer (@mention + upload + GitHub-issue), thread, live task card, tasks board, profiles; SQLite persistence; SSE; the EveSession impls + worker. |
| [`sandbox-repo`](sandbox-repo) | A tiny project with a planted bug for eve to fix. |

**SSE = SQLite-as-bus.** The worker (producer) and the SSE route (consumer) are
different processes, so events are tailed from `task_events` by a monotonic `seq`
— cross-process correct, with free replay/reconnect via `Last-Event-ID`.

## Commands

```bash
npm run dev        # web (http://localhost:3000) + worker
npm run seed       # reset + seed demo data
npm run reset      # wipe data
npm run test       # coding-runner NDJSON parser tests
npm run typecheck  # typecheck all workspaces
```

## Notes & limits (MVP)

- No real auth — switch "current user" via the header (the `sb_uid` cookie).
- Data lives in `.data/` (SQLite + uploads + per-task work copies + artifacts).
- `agent/channels/eve.ts` uses `none()` for a public demo; use real auth in prod.
- Requires Node ≥ 24 (eve).
