// Per-task working copies + pure-JS diffing (no git, no child processes).
//
// We deliberately avoid spawning git: it's slow/blocked under some runtimes
// (tsx intercepts child spawns) and on some volumes, and a tree snapshot diff is
// all we need. We copy the repo, snapshot text files before and after the change,
// and produce a real unified diff with jsdiff.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import { createTwoFilesPatch } from "diff";
import type { ChangedFile } from "@slackbar/shared";
import { workBaseDir } from "@slackbar/shared";

const IGNORE = new Set([".git", "node_modules", ".next", ".data", "dist", ".DS_Store"]);
const MAX_FILE_BYTES = 512 * 1024;
const NUL = String.fromCharCode(0);

/** Copy `srcRepo` into a fresh per-task work dir (no git init). */
export function prepareWorkRepo(srcRepo: string, taskId: string): string {
  const dest = resolve(workBaseDir(), taskId);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  try {
    cpSync(srcRepo, dest, {
      recursive: true,
      filter: (src) => !IGNORE.has(src.split("/").pop() ?? ""),
    });
  } catch {
    /* source may not exist; an empty work dir is fine */
  }
  return dest;
}

export type TreeSnapshot = Map<string, string>;

/** Snapshot all text files under `dir` (relative path -> contents). */
export function snapshotTree(dir: string): TreeSnapshot {
  const snap: TreeSnapshot = new Map();
  const walk = (abs: string) => {
    let entries;
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (IGNORE.has(e.name)) continue;
      const child = resolve(abs, e.name);
      if (e.isDirectory()) {
        walk(child);
      } else if (e.isFile()) {
        try {
          if (statSync(child).size > MAX_FILE_BYTES) continue;
          const content = readFileSync(child, "utf8");
          if (content.includes(NUL)) continue; // skip binary
          snap.set(relative(dir, child), content);
        } catch {
          /* unreadable; skip */
        }
      }
    }
  };
  walk(dir);
  return snap;
}

export interface DiffResult {
  diff: string;
  changedFiles: ChangedFile[];
}

/** Produce a unified diff (and per-file stats) between two tree snapshots. */
export function diffSnapshots(before: TreeSnapshot, after: TreeSnapshot): DiffResult {
  const paths = new Set<string>([...before.keys(), ...after.keys()]);
  const parts: string[] = [];
  const changedFiles: ChangedFile[] = [];

  for (const path of [...paths].sort()) {
    const b = before.get(path);
    const a = after.get(path);
    if (b === a) continue;
    const status: ChangedFile["status"] = b === undefined ? "added" : a === undefined ? "deleted" : "modified";

    const patch = createTwoFilesPatch(`a/${path}`, `b/${path}`, b ?? "", a ?? "", "", "", { context: 3 });
    let additions = 0;
    let deletions = 0;
    for (const line of patch.split("\n")) {
      if (line.startsWith("+") && !line.startsWith("+++")) additions++;
      else if (line.startsWith("-") && !line.startsWith("---")) deletions++;
    }
    // Drop jsdiff's leading "===" separator (and optional Index: line).
    const body = patch.replace(/^(Index:.*\n)?=+\n/, "");
    parts.push(`diff --git a/${path} b/${path}\n${body}`);
    changedFiles.push({ path, status, additions, deletions });
  }

  return { diff: parts.join("\n").trim(), changedFiles };
}

export function cleanupWorkRepo(taskId: string): void {
  rmSync(resolve(workBaseDir(), taskId), { recursive: true, force: true });
}
