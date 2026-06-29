import { defineAgent } from "eve";

// The "pi" colleague. Reasons about an @mention, then delegates the actual
// coding to the pi agent via the run_pi_task tool. Model resolves through AI
// Gateway on Vercel (or BYOK via env in local LIVE mode).
export default defineAgent({
  model: "anthropic/claude-sonnet-4.6",
});
