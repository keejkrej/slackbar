// Runtime configuration: filesystem locations and execution-mode detection.
// All paths are resolved to absolute up front so they're stable regardless of
// which process (Next dev, worker, eve runtime) or cwd is in play.
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, resolve } from "node:path";
import type { TaskMode } from "./domain";

/** Walk up from cwd to find the slackbar repo root (the workspace package.json). */
export function projectRoot(): string {
  let dir = process.cwd();
  for (let i = 0; i < 8; i++) {
    const pkg = resolve(dir, "package.json");
    if (existsSync(pkg)) {
      try {
        const json = JSON.parse(readFileSync(pkg, "utf8")) as { name?: string };
        if (json.name === "slackbar") return dir;
      } catch {
        /* ignore */
      }
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

function resolveFromRoot(envVal: string | undefined, fallback: string): string {
  const root = projectRoot();
  if (envVal && envVal.length > 0) {
    return isAbsolute(envVal) ? envVal : resolve(root, envVal);
  }
  return resolve(root, fallback);
}

export function dataDir(): string {
  return resolveFromRoot(process.env.SLACKBAR_DATA_DIR, ".data");
}
export function dbPath(): string {
  return resolve(dataDir(), "slackbar.db");
}
export function uploadsDir(): string {
  return resolve(dataDir(), "uploads");
}
export function artifactsBaseDir(): string {
  return resolveFromRoot(process.env.SLACKBAR_ARTIFACTS_DIR, ".data/artifacts");
}
export function workBaseDir(): string {
  // Per-task git work copies live on the internal OS temp dir, not under .data.
  // Some external/network volumes block `git add` (the worktree index refresh),
  // so we keep git operations on local fast storage. Override with SLACKBAR_WORK_DIR.
  if (process.env.SLACKBAR_WORK_DIR) {
    return isAbsolute(process.env.SLACKBAR_WORK_DIR)
      ? process.env.SLACKBAR_WORK_DIR
      : resolve(projectRoot(), process.env.SLACKBAR_WORK_DIR);
  }
  return resolve(tmpdir(), "slackbar-work");
}
export function repoPath(): string {
  return resolveFromRoot(process.env.SLACKBAR_REPO, "sandbox-repo");
}
export function codingCliBin(): string {
  // Optional: an absolute path to an external coding CLI that eve can shell out
  // to in LIVE mode (it must emit a line-delimited JSON event stream). Unset by default —
  // when absent, runs fall back to the in-process simulated engine.
  return process.env.CODING_CLI_BIN ?? "";
}

const PROVIDER_KEY_ENV = [
  "AI_GATEWAY_API_KEY",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_OAUTH_TOKEN",
  "OPENAI_API_KEY",
  "GEMINI_API_KEY",
  "OPENROUTER_API_KEY",
  "GROQ_API_KEY",
  "XAI_API_KEY",
];

export function hasProviderKeys(): boolean {
  return PROVIDER_KEY_ENV.some((k) => (process.env[k] ?? "").length > 0);
}

export function forceStub(): boolean {
  const v = (process.env.CODING_RUNNER_STUB ?? "").toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

/** Should the coding runner simulate rather than spawn an external CLI? */
export function shouldSimulate(): boolean {
  return forceStub() || !hasProviderKeys();
}

/**
 * Resolve the orchestration mode. "live" mounts the real eve runtime and drives
 * a real eve session; "demo" uses the in-process simulator. Auto picks live only
 * when provider keys exist and stub isn't forced.
 */
export function resolveMode(): TaskMode {
  const explicit = (process.env.SLACKBAR_MODE ?? "auto").toLowerCase();
  if (explicit === "live") return "live";
  if (explicit === "demo") return "demo";
  return hasProviderKeys() && !forceStub() ? "live" : "demo";
}

export function eveAgentUrl(): string {
  return process.env.EVE_AGENT_URL ?? "http://127.0.0.1:3000";
}
