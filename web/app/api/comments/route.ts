import { NextResponse } from "next/server";
import { createComment } from "@/lib/repo";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const me = await currentUser();
  const body = (await req.json()) as { postId?: string; body?: string };
  if (!body.postId || !body.body?.trim()) {
    return NextResponse.json({ error: "missing postId or body" }, { status: 400 });
  }
  const result = createComment({ postId: body.postId, authorId: me.id, body: body.body });
  return NextResponse.json(result);
}
