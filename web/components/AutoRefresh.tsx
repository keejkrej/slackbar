"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Lightweight feed-level liveness: re-runs server components on an interval so
// new posts/replies and finalized task summaries appear without a manual reload.
// (The task card itself streams instantly over SSE.)
export function AutoRefresh({ intervalMs = 4000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const i = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(i);
  }, [router, intervalMs]);
  return null;
}
