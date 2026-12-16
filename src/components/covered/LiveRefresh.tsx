"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps a page current without a reload. Every so often, and whenever the tab
 * comes back into view, it asks the server for a fresh render; the server
 * syncs scores with ESPN (at most once every five minutes) and settles any game that
 * has ended, so balances, standings and results move on their own. It only
 * runs while the page is visible.
 */
export function LiveRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      last = Date.now();
      router.refresh();
    };
    const id = window.setInterval(refresh, seconds * 1000);
    const onShow = () => {
      if (Date.now() - last > 20_000) refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [router, seconds]);
  return null;
}
