import { NextResponse } from "next/server";
import { mentionableUsers } from "@/lib/repo";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return NextResponse.json({ users: mentionableUsers() });
}
