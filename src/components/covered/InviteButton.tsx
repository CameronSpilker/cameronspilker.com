"use client";

import { useState } from "react";
import { covered as copy } from "@/content/covered";

/** Copies the league's invite link, or opens the share sheet on a phone. */
export function InviteButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(copy.league.invite, url);
    }
  }
  return (
    <button onClick={share} className="cv-btn-ghost" title={copy.league.inviteHint}>
      {copied ? copy.league.copied : copy.league.invite}
    </button>
  );
}
