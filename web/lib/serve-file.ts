// Safely serve a file from a base directory (artifacts / uploads), guarding
// against path traversal. The browser only ever talks to the Next origin; this
// is how it reaches connector-produced artifacts written by the worker.
import { readFile } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve } from "node:path";

const CONTENT_TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json",
  ".patch": "text/plain; charset=utf-8",
  ".diff": "text/plain; charset=utf-8",
};

export async function serveFile(baseDir: string, segments: string[]): Promise<Response> {
  const target = resolve(baseDir, ...segments.map((s) => decodeURIComponent(s)));
  const rel = relative(baseDir, target);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    return new Response("Forbidden", { status: 403 });
  }
  try {
    const buf = await readFile(target);
    const ct = CONTENT_TYPES[extname(target).toLowerCase()] ?? "application/octet-stream";
    return new Response(new Uint8Array(buf), {
      headers: { "content-type": ct, "cache-control": "public, max-age=3600" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
