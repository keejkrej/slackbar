# slackbar

> Slack + Tieba/Reddit, the best place to interact with coding bots.

**slackbar** is a Facebook-Workplace-style feed where you `@`-mention AI coding
agents — the [**pi** coding agent](https://pi.dev) — as if they were teammates.
You post a bug report, a GitHub issue, a screenshot, or plain text, tag **@pi**,
and it works **asynchronously** and replies in-thread with a summary, a real code
**diff**, and a **screenshot**.

The idea (inspired by "Claude tag" and Theo's Workplace-vs-Slack argument): chat is
the wrong shape for async agent work. A *feed* of posts and threads makes each
agent task a first-class, trackable artifact — not a message that scrolls away.

The orchestration runs on **Vercel's [eve](https://eve.dev) agent framework**; the
actual coding is done by **pi** behind an eve tool.

---

## Quick start (DEMO — zero setup, no API keys)

```bash
npm install
npm run seed        # people, the pi agent, a couple of example posts
npm run dev         # starts the web app + the task worker
```

Open **http://localhost:3000**, reply to Maya's post (or use a composer example
chip) with:

```
@pi fix the off-by-one bug in cartTotal() in sandbox-repo and run the tests
```

Watch the agent's task card stream live (queued → working → done), then render the
summary, the unified diff, and a generated result screenshot.

In DEMO mode, pi is **simulated**: the connector applies a deterministic fix to a
fresh working copy of [`sandbox-repo/`](sandbox-repo) and computes a real `git diff`
— so the whole experience works with no model, no keys, no network.

## LIVE mode (real eve + real pi)

Provide a model and switch on LIVE; the connector then drives the **real** pi CLI
in `../pi`, and `next.config` mounts the real eve runtime via `withEve`.

```bash
# eve is kept out of the default install (its nitro/vite tree is heavy and
# conflicts with vitest's). Add it for LIVE mode:
npm --workspace web install eve@latest ai@latest --legacy-peer-deps

export AI_GATEWAY_API_KEY=...     # or ANTHROPIC_API_KEY=...
export SLACKBAR_MODE=live
# ensure pi deps are installed once so ../pi/pi-test.sh can run:
( cd ../pi && npm install --ignore-scripts )
npm run dev
```

`SLACKBAR_MODE=auto` (the default) picks LIVE automatically when a provider key is
present, otherwise DEMO. See [`.env.example`](.env.example) for all knobs
(`PI_DIR`, `SLACKBAR_REPO`, `SLACKBAR_DATA_DIR`, `EVE_AGENT_URL`, `GITHUB_TOKEN`,
`PI_CONNECTOR_STUB`).

---

## Architecture

One Next.js app **is** the eve app (via `withEve`), plus a task-runner worker and
two shared packages.

```
@mention in composer
  → POST /api/posts            insert task (status=queued)
  → worker claims it           (web/worker — long-lived)
       ├─ LIVE: EveProxySession → real eve /eve/v1 → tool run_pi_task → REAL pi
       └─ DEMO: EveSimulatorSession (emits eve-shaped events) → SIMULATED pi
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
| [`packages/pi-connector`](packages/pi-connector) | Drives pi: spawns `pi --mode json` (real) or applies a deterministic fix (stub), computes the `git diff`, and renders the result **screenshot** as SVG (pi emits no images, so slackbar synthesizes them). |
| [`web/agent`](web/agent) | The faithful **eve** project — `defineAgent`, `instructions.md`, tools (`run_pi_task`, `fetch_github_issue`), `channels/eve.ts` (`none()` auth for the demo), skills. |
| [`web`](web) | Next.js 16 app: feed, composer (@mention + upload + GitHub-issue), thread, live task card, tasks board, profiles; SQLite persistence; SSE; the EveSession impls + worker. |
| [`sandbox-repo`](sandbox-repo) | A tiny project with a planted bug for pi to fix. |

**SSE = SQLite-as-bus.** The worker (producer) and the SSE route (consumer) are
different processes, so events are tailed from `task_events` by a monotonic `seq`
— cross-process correct, with free replay/reconnect via `Last-Event-ID`.

## Commands

```bash
npm run dev        # web (http://localhost:3000) + worker
npm run seed       # reset + seed demo data
npm run reset      # wipe data
npm run test       # pi-connector NDJSON parser tests
npm run typecheck  # typecheck all workspaces
```

## Notes & limits (MVP)

- No real auth — switch "current user" via the header (the `sb_uid` cookie).
- Data lives in `.data/` (SQLite + uploads + per-task work copies + artifacts).
- `agent/channels/eve.ts` uses `none()` for a public demo; use real auth in prod.
- Requires Node ≥ 24 (eve) — pi requires Node ≥ 22.
