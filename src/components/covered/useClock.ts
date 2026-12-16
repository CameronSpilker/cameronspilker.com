"use client";

import { useEffect, useState } from "react";

/**
 * The time now, ticking every 30 seconds. It starts from the server's clock,
 * so the first render matches on both sides of hydration.
 */
export function useClock(start: number): number {
  const [t, setT] = useState(start);
  useEffect(() => {
    const id = window.setInterval(() => setT(Date.now()), 30_000);
    const first = window.setTimeout(() => setT(Date.now()), 0);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, []);
  return t;
}
