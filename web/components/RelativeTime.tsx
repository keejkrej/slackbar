"use client";
import { useEffect, useState } from "react";
import { relativeTime } from "@/lib/format";

export function RelativeTime({ ts }: { ts: number }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(i);
  }, []);
  return <time dateTime={new Date(ts).toISOString()}>{relativeTime(ts)}</time>;
}
