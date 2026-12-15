"use client";

import { useEffect, useState } from "react";

/**
 * Time left until kickoff, as "2h 14m" or "3d 4h". It starts from the
 * server's clock, so both sides render the same thing, then ticks on its own.
 */
export function Countdown({ iso, now, className = "" }: { iso: string; now: number; className?: string }) {
  const [t, setT] = useState(now);
  useEffect(() => {
    const id = window.setInterval(() => setT(Date.now()), 30_000);
    const first = window.setTimeout(() => setT(Date.now()), 0);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, []);
  const left = Date.parse(iso) - t;
  if (left <= 0) return null;
  return (
    <time dateTime={iso} className={className}>
      {until(left)}
    </time>
  );
}

export function until(ms: number): string {
  const m = Math.max(1, Math.floor(ms / 60_000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m`;
}
