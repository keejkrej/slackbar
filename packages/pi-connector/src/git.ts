// Deprecated: git-based diffing was replaced by a pure-JS tree snapshot diff
// (see ./tree.ts) to avoid spawning child processes. Kept as a thin re-export
// for backward compatibility.
export { cleanupWorkRepo, diffSnapshots, prepareWorkRepo, snapshotTree } from "./tree";
export type { DiffResult, TreeSnapshot } from "./tree";
