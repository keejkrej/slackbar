import { NextResponse } from "next/server";
import { listTasks } from "@/lib/repo";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return NextResponse.json({ tasks: listTasks() });
}
