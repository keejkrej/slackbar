// Seed the slackbar database with people, the eve agent, groups, and a couple of
// example posts. Idempotent: wipes existing rows and re-inserts. `npm run seed`.
import { randomUUID } from "node:crypto";
import { db } from "../lib/db";

const d = db();
const now = Date.now();
const id = () => randomUUID();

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

// ── users ────────────────────────────────────────────────────────────────────
const users = [
  { handle: "you", name: "You", kind: "human", avatar: "🦊", title: "Engineer", bio: "That's you. Tag @eve to get work done." },
  { handle: "maya", name: "Maya Chen", kind: "human", avatar: "👩🏻‍💼", title: "Product Manager", bio: "Keeping checkout shipping smoothly." },
  { handle: "devon", name: "Devon Park", kind: "human", avatar: "🧑🏽‍🎨", title: "Designer", bio: "Pixels, flows, and the occasional bug report." },
  { handle: "sam", name: "Sam Rivera", kind: "human", avatar: "🧑🏻‍💻", title: "Staff Engineer", bio: "Reviews everything eve ships." },
  {
    handle: "eve",
    name: "eve",
    kind: "agent",
    avatar: "🤖",
    title: "Coding agent",
    bio: "Autonomous coding colleague. @-mention me with a bug, a GitHub issue, a screenshot, or text — I work async and reply with a diff + screenshot.",
  },
];
const userId: Record<string, string> = {};
const insUser = d.prepare(
  "INSERT INTO users (id, kind, handle, name, avatar, bio, title) VALUES (?, ?, ?, ?, ?, ?, ?)",
);
for (const u of users) {
  const uid = id();
  userId[u.handle] = uid;
  insUser.run(uid, u.kind, u.handle, u.name, u.avatar, u.bio, u.title);
}

// ── groups ───────────────────────────────────────────────────────────────────
const groups = [
  { slug: "engineering", name: "Engineering", description: "Where the building happens." },
  { slug: "general", name: "General", description: "Company-wide updates." },
];
const groupId: Record<string, string> = {};
const insGroup = d.prepare("INSERT INTO groups (id, name, slug, description) VALUES (?, ?, ?, ?)");
for (const g of groups) {
  const gid = id();
  groupId[g.slug] = gid;
  insGroup.run(gid, g.name, g.slug, g.description);
}

// ── example posts (no @eve mentions, so the feed starts clean) ────────────────
const insPost = d.prepare("INSERT INTO posts (id, group_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)");
const posts = [
  {
    author: "maya",
    group: "engineering",
    body: "🛒 Heads up: the **checkout total is coming out wrong** in `sandbox-repo`. Steps: add a couple of items to the cart and the total throws / shows `NaN`. Could someone take a look?\n\nYou can hand this to @eve — just reply tagging it with the repro.",
    ago: 1000 * 60 * 26,
  },
  {
    author: "sam",
    group: "engineering",
    body: "Reminder: anything **@eve** ships shows up in the thread as a diff + screenshot. Skim it like a PR before you merge. 👀",
    ago: 1000 * 60 * 60 * 3,
  },
  {
    author: "devon",
    group: "general",
    body: "Welcome to **slackbar** 👋 — it's like Workplace, but your AI coding colleagues are first-class teammates. Post an update, or @mention an agent to get real work done asynchronously.",
    ago: 1000 * 60 * 60 * 8,
  },
];
for (const p of posts) {
  insPost.run(id(), groupId[p.group], userId[p.author], p.body, now - p.ago);
}

console.log(`Seeded ${users.length} users, ${groups.length} groups, ${posts.length} posts.`);
console.log("Open http://localhost:3000 and reply to Maya's post with: @eve fix the cart total bug in sandbox-repo");
