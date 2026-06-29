import { NextResponse } from "next/server";
import { createPost, getFeed } from "@/lib/repo";
import { currentUser } from "@/lib/session";
import type { NewAttachment } from "@/lib/repo";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const group = url.searchParams.get("group") ?? undefined;
  return NextResponse.json({ posts: getFeed(group) });
}

export async function POST(req: Request): Promise<Response> {
  const me = await currentUser();
  const body = (await req.json()) as {
    body?: string;
    groupSlug?: string;
    attachments?: NewAttachment[];
  };
  if (!body.body || body.body.trim().length === 0) {
    return NextResponse.json({ error: "empty post" }, { status: 400 });
  }
  const result = createPost({
    groupSlug: body.groupSlug ?? "engineering",
    authorId: me.id,
    body: body.body,
    attachments: body.attachments ?? [],
  });
  return NextResponse.json(result);
}
