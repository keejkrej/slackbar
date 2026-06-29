import type { NextConfig } from "next";

const base: NextConfig = {
  // better-sqlite3 is a native module — never bundle it.
  serverExternalPackages: ["better-sqlite3"],
  // Workspace packages ship TypeScript source; let Next transpile them.
  transpilePackages: ["@slackbar/shared", "@slackbar/coding-runner"],
};

function liveModeRequested(): boolean {
  const mode = (process.env.SLACKBAR_MODE ?? "auto").toLowerCase();
  if (mode === "live") return true;
  if (mode === "demo") return false;
  // auto: live only when a provider key is present
  return [
    "AI_GATEWAY_API_KEY",
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_OAUTH_TOKEN",
    "OPENAI_API_KEY",
    "GEMINI_API_KEY",
    "OPENROUTER_API_KEY",
  ].some((k) => (process.env[k] ?? "").length > 0);
}

// In LIVE mode, mount the real eve runtime into Next via withEve (serves
// /eve/v1/*). In DEMO mode (default), skip it entirely so the app runs with zero
// setup and no eve install required.
export default async function config(): Promise<NextConfig> {
  if (!liveModeRequested()) return base;
  try {
    // eve is an optional LIVE-only dependency (kept out of the default install),
    // so resolve it dynamically and tolerate its absence.
    const mod = (await import("eve/next" as string)) as {
      withEve: (config: NextConfig, opts?: { devServerTimeoutMs?: number }) => NextConfig;
    };
    return mod.withEve(base, { devServerTimeoutMs: 300_000 });
  } catch (err) {
    console.warn(
      "[slackbar] LIVE mode requested but eve is unavailable — running without the eve runtime.",
      (err as Error).message,
    );
    return base;
  }
}
