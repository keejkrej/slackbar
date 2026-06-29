import { defineAgent } from "eve";

// eve — the coding colleague. Reasons about an @mention, then does the work
// itself via the run_coding_task tool. Model resolves through AI Gateway on
// Vercel (or BYOK via env in local LIVE mode).
export default defineAgent({
  model: "anthropic/claude-sonnet-4.6",
});
