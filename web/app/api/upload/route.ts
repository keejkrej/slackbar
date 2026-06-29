import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { NextResponse } from "next/server";
import { uploadsDir } from "@slackbar/shared";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "no file" }, { status: 400 });
  }
  const dir = uploadsDir();
  await mkdir(dir, { recursive: true });
  const ext = extname(file.name) || "";
  const fname = `${randomUUID()}${ext}`;
  const abs = resolve(dir, fname);
  await writeFile(abs, Buffer.from(await file.arrayBuffer()));
  const mime = file.type || "application/octet-stream";
  return NextResponse.json({
    kind: mime.startsWith("image/") ? "image" : "file",
    name: file.name,
    url: `/uploads/${fname}`,
    path: abs,
    mime,
  });
}
