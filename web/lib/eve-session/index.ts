import type { EveSession, TaskMode } from "@slackbar/shared";
import { EveProxySession } from "./proxy";
import { EveSimulatorSession } from "./simulator";

/** Pick the EveSession implementation for a task's mode. */
export function createEveSession(mode: TaskMode): EveSession {
  return mode === "live" ? new EveProxySession() : new EveSimulatorSession();
}

export { EveProxySession, EveSimulatorSession };
