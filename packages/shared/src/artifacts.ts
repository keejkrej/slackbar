// Artifact path/URL helpers. The connector (running in either the worker process
// or the eve runtime) writes artifacts under SLACKBAR_ARTIFACTS_DIR and returns
// relative `/artifacts/...` URLs. The Next app serves that dir via a route
// handler, so the browser only ever talks to its own origin. Never hand absolute
// filesystem paths or base64 blobs to the browser.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { artifactsBaseDir } from "./config";

/** Absolute directory for a task's artifacts (created on demand). */
export function artifactDir(taskId: string): string {
  const dir = resolve(artifactsBaseDir(), taskId);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Absolute path to write an artifact file. */
export function artifactPath(taskId: string, name: string): string {
  return resolve(artifactDir(taskId), name);
}

/** Browser-facing relative URL for an artifact. */
export function artifactUrl(taskId: string, name: string): string {
  return `/artifacts/${encodeURIComponent(taskId)}/${encodeURIComponent(name)}`;
}
