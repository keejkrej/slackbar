// Wipe all slackbar data (keeps the schema). `npm run reset`.
import { db } from "../lib/db";

const d = db();
const TABLES = [
  "task_events",
  "task_artifacts",
  "tasks",
  "mentions",
  "attachments",
  "reactions",
  "notifications",
  "comments",
  "posts",
  "memberships",
  "groups",
  "users",
];
for (const t of TABLES) d.prepare(`DELETE FROM ${t}`).run();
console.log("Cleared all slackbar data. Run `npm run seed` to repopulate.");
