// eve never emits images, so slackbar synthesizes the "result screenshot" from
// the work it produced: a polished SVG card showing changed files and a diff
// snippet. Pure string output — zero native deps, renders anywhere an <img> does.
import { writeFileSync } from "node:fs";
import { artifactPath, artifactUrl } from "@slackbar/shared";
import type { Artifact, ChangedFile } from "@slackbar/shared";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const C = {
  bg: "#0d1117",
  panel: "#161b22",
  border: "#30363d",
  text: "#e6edf3",
  muted: "#8b949e",
  add: "#2ea043",
  addBg: "#0f2417",
  del: "#f85149",
  delBg: "#2a1416",
  ctx: "#8b949e",
  accent: "#7c5cff",
  green: "#2ea043",
};

export interface ResultScreenshotOpts {
  taskId: string;
  title: string;
  changedFiles: ChangedFile[];
  diff: string;
  statusLabel: string; // e.g. "checks passed", "1 file changed"
  ok: boolean;
}

/** Render the headline result screenshot and return it as an image Artifact. */
export function renderResultScreenshot(opts: ResultScreenshotOpts): Artifact {
  const { taskId } = opts;
  const W = 920;
  const padX = 24;
  const lineH = 18;

  const fileRows = opts.changedFiles.slice(0, 8);
  const moreFiles = opts.changedFiles.length - fileRows.length;

  const diffLines = opts.diff
    .split("\n")
    .filter((l) => !l.startsWith("diff --git") && !l.startsWith("index ") && !l.startsWith("--- ") && !l.startsWith("+++ "))
    .slice(0, 30);

  // Layout math
  const headerH = 64;
  const filesHeaderY = headerH + 28;
  const filesStartY = filesHeaderY + 24;
  const filesH = fileRows.length * 22 + (moreFiles > 0 ? 22 : 0);
  const diffHeaderY = filesStartY + filesH + 18;
  const diffStartY = diffHeaderY + 28;
  const diffH = diffLines.length * lineH + 16;
  const H = diffStartY + diffH + 20;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="ui-monospace, 'SF Mono', Menlo, monospace">`,
  );
  parts.push(`<rect width="${W}" height="${H}" rx="14" fill="${C.bg}"/>`);

  // window chrome
  parts.push(`<circle cx="26" cy="26" r="6" fill="#ff5f56"/>`);
  parts.push(`<circle cx="46" cy="26" r="6" fill="#ffbd2e"/>`);
  parts.push(`<circle cx="66" cy="26" r="6" fill="#27c93f"/>`);
  parts.push(
    `<text x="${W / 2}" y="31" text-anchor="middle" fill="${C.muted}" font-size="13">eve · slackbar result</text>`,
  );
  parts.push(`<line x1="0" y1="48" x2="${W}" y2="48" stroke="${C.border}"/>`);

  // title + status badge
  parts.push(
    `<text x="${padX}" y="${headerH - 2}" fill="${C.text}" font-size="15" font-weight="600">${esc(
      opts.title.slice(0, 78),
    )}</text>`,
  );
  const badgeColor = opts.ok ? C.green : C.del;
  const badgeText = `${opts.ok ? "✓" : "✗"} ${opts.statusLabel}`;
  const badgeW = 16 + badgeText.length * 7.2;
  parts.push(
    `<rect x="${W - padX - badgeW}" y="${headerH - 20}" width="${badgeW}" height="22" rx="11" fill="${badgeColor}1a" stroke="${badgeColor}"/>`,
  );
  parts.push(
    `<text x="${W - padX - badgeW / 2}" y="${headerH - 5}" text-anchor="middle" fill="${badgeColor}" font-size="12">${esc(
      badgeText,
    )}</text>`,
  );

  // changed files
  parts.push(`<text x="${padX}" y="${filesHeaderY}" fill="${C.muted}" font-size="12">CHANGED FILES</text>`);
  let fy = filesStartY + 12;
  for (const f of fileRows) {
    const sign = f.status === "added" ? "+" : f.status === "deleted" ? "−" : "±";
    parts.push(`<text x="${padX}" y="${fy}" fill="${C.text}" font-size="13">${esc(sign)} ${esc(f.path.slice(0, 70))}</text>`);
    const stat = `+${f.additions} −${f.deletions}`;
    parts.push(`<text x="${W - padX}" y="${fy}" text-anchor="end" fill="${C.muted}" font-size="12">${esc(stat)}</text>`);
    fy += 22;
  }
  if (moreFiles > 0) {
    parts.push(`<text x="${padX}" y="${fy}" fill="${C.muted}" font-size="12">…and ${moreFiles} more</text>`);
  }

  // diff snippet panel
  parts.push(`<text x="${padX}" y="${diffHeaderY}" fill="${C.muted}" font-size="12">DIFF</text>`);
  parts.push(
    `<rect x="${padX - 8}" y="${diffStartY - 14}" width="${W - 2 * (padX - 8)}" height="${diffH}" rx="8" fill="${C.panel}" stroke="${C.border}"/>`,
  );
  let dy = diffStartY;
  for (const raw of diffLines) {
    const line = raw.length > 110 ? `${raw.slice(0, 110)}…` : raw;
    let color = C.ctx;
    let bg = "";
    if (line.startsWith("@@")) color = C.accent;
    else if (line.startsWith("+")) {
      color = C.add;
      bg = C.addBg;
    } else if (line.startsWith("-")) {
      color = C.del;
      bg = C.delBg;
    } else color = C.text;
    if (bg) {
      parts.push(`<rect x="${padX - 4}" y="${dy - 13}" width="${W - 2 * (padX - 4)}" height="${lineH}" fill="${bg}"/>`);
    }
    parts.push(`<text x="${padX}" y="${dy}" fill="${color}" font-size="12.5" xml:space="preserve">${esc(line) || " "}</text>`);
    dy += lineH;
  }

  parts.push(`</svg>`);

  const name = "result.svg";
  writeFileSync(artifactPath(taskId, name), parts.join("\n"), "utf8");
  return {
    kind: "image",
    title: "Result screenshot",
    url: artifactUrl(taskId, name),
    mime: "image/svg+xml",
  };
}

/** Build the diff Artifact (carries raw diff + per-file stats for the UI viewer). */
export function diffArtifact(diff: string, changedFiles: ChangedFile[]): Artifact {
  const additions = changedFiles.reduce((s, f) => s + f.additions, 0);
  const deletions = changedFiles.reduce((s, f) => s + f.deletions, 0);
  return {
    kind: "diff",
    title: `${changedFiles.length} file${changedFiles.length === 1 ? "" : "s"} changed`,
    url: "",
    additions,
    deletions,
    diff,
    changedFiles,
  };
}
