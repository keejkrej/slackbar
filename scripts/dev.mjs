// Dev orchestrator: runs the Next.js app (the slackbar UI + API) and the
// task-runner worker (which drives eve sessions and writes results to SQLite)
// side by side, with prefixed output and clean shutdown. `npm run dev`.
import { spawn } from "node:child_process";

const procs = [
  { name: "web   ", color: "\x1b[36m", cmd: "npm", args: ["--workspace", "web", "run", "dev"] },
  { name: "worker", color: "\x1b[35m", cmd: "npm", args: ["--workspace", "web", "run", "worker"] },
];

const RESET = "\x1b[0m";
const children = [];
let shuttingDown = false;

function prefixStream(stream, name, color, isErr) {
  let buf = "";
  stream.on("data", (chunk) => {
    buf += chunk.toString();
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const out = isErr ? process.stderr : process.stdout;
      out.write(`${color}[${name}]${RESET} ${line}\n`);
    }
  });
}

for (const p of procs) {
  const child = spawn(p.cmd, p.args, { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  prefixStream(child.stdout, p.name, p.color, false);
  prefixStream(child.stderr, p.name, p.color, true);
  child.on("exit", (code) => {
    if (!shuttingDown) {
      process.stdout.write(`${p.color}[${p.name}]${RESET} exited (${code}). Shutting down.\n`);
      shutdown();
    }
  });
  children.push(child);
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) {
    if (!c.killed) c.kill("SIGTERM");
  }
  setTimeout(() => process.exit(0), 500);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

process.stdout.write(
  "\x1b[1mslackbar\x1b[0m dev — web on http://localhost:3000  (worker running)\n" +
    "Run `npm run seed` once in another terminal if the feed is empty.\n\n",
);
