"use client";

import { useState } from "react";
import { covered as copy } from "@/content/covered";

/**
 * Copies the league's invite link, or opens the share sheet on a phone.
 * `compact` drops the word on a narrow phone, where the league's name needs the room.
 */
export function InviteButton({ path, compact = false }: { path: string; compact?: boolean }) {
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
      window.prompt(copy.league.inviteCopy, url);
    }
  }
  return (
    <button
      onClick={share}
      className={`cv-btn-ghost shrink-0 ${compact ? "px-3 min-[400px]:px-4" : ""}`}
      title={copy.league.inviteHint}
      aria-label={compact ? copy.league.inviteCopy : undefined}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path
          d="M16 8a3 3 0 1 0 0-.01M8 15a3 3 0 1 0 0-.01M16 22a3 3 0 1 0 0-.01M10.6 13.5l4.8-2.8M10.6 16.5l4.8 2.8"
          strokeLinecap="round"
        />
      </svg>
      <span className={compact ? "hidden min-[400px]:inline" : undefined}>{copied ? copy.league.copied : copy.league.invite}</span>
    </button>
  );
}
