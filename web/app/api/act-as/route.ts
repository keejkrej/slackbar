import { NextResponse } from "next/server";
import { getUserByHandle } from "@/lib/repo";

export const dynamic = "force-dynamic";

// Switch the "current user" (no real auth in the MVP). Sets the sb_uid cookie.
export async function POST(req: Request): Promise<Response> {
  const { handle } = (await req.json()) as { handle?: string };
  if (!handle) return NextResponse.json({ error: "missing handle" }, { status: 400 });
  const user = getUserByHandle(handle);
  if (!user || user.kind !== "human") {
    return NextResponse.json({ error: "unknown human" }, { status: 404 });
  }
  const res = NextResponse.json({ user });
  res.cookies.set("sb_uid", user.id, { path: "/", httpOnly: false, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  return res;
}
