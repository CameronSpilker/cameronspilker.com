"use client";

import { useSyncExternalStore } from "react";

/**
 * A kickoff time in the reader's own time zone. The server renders Eastern
 * (where the playoff schedule is published), and the browser swaps in local
 * time once it is running, without a hydration mismatch.
 */
const subscribe = () => () => {};

function format(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" }).format(d);
  return `${day} · ${time}`;
}

export function LocalTime({ iso, className = "" }: { iso: string; className?: string }) {
  const text = useSyncExternalStore(
    subscribe,
    () => format(iso),
    () => format(iso, "America/New_York"),
  );
  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}
