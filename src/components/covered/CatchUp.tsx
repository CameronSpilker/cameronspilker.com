"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { formatLine, signedChips } from "@/lib/covered/lines";
import type { LeagueCatchUp } from "@/lib/covered/server/view";
import { Avatar } from "./Avatar";
import { BetAmount } from "./BetStub";
import { LocalTime } from "./LocalTime";
import { Medal } from "./Standings";
import { TeamLogo } from "./TeamLogo";
import { Trend } from "./Icons";

const subscribe = () => () => {};

function wasClosed(key: string): boolean {
  try {
    return sessionStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/**
 * What settled while you were away, as a sheet from the bottom on your first
 * page back: your net, your place as a medal with an arrow for the spots you
 * moved, each result with its final (your team's score first), and the
 * league's best night and closest miss. Numbers and marks, few words.
 *
 * It keeps what it was first given. The page refreshes itself every minute or
 * so, and by then the visit is marked, so a refresh brings no catch up; the
 * sheet stays open until it is closed rather than vanishing mid read, and a
 * game that ends while you watch never pops one up.
 */
export function CatchUp({ data, pick }: { data: LeagueCatchUp | null; pick?: { href: string; open: number } }) {
  const t = copy.catchUp;
  const [shown] = useState(data);
  const key = shown ? `cv-caught-up:${shown.since}` : "";
  // Going back to a page can bring its old render back, so the tab remembers
  // which catch up was closed. The server never shows it: it opens once the
  // page is running.
  const dismissed = useSyncExternalStore(subscribe, () => wasClosed(key), () => true);
  const [closed, setClosed] = useState(false);
  const open = !!shown && !dismissed && !closed;
  const close = useCallback(() => {
    setClosed(true);
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      // No storage (a private window, say): it may show again on going back.
    }
  }, [key]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, close]);

  if (!open || !shown) return null;
  const c = shown;
  const moved = c.rank.was - c.rank.now;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t.title}>
      <button aria-label={t.close} className="absolute inset-0 bg-black/60" onClick={close} />
      <div className="cv-panel relative flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[1.5rem] rounded-b-none sm:rounded-[1.5rem]">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-4 sm:px-5 sm:pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="cv-wide text-xl leading-tight uppercase">{t.title}</h2>
              <p className="cv-label mt-1 leading-snug">
                {t.since} <LocalTime iso={c.since} />
              </p>
            </div>
            <button onClick={close} className="cv-icon-btn shrink-0" aria-label={t.close}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* What you made, and where it put you: a medal with your place, and the spots you moved beside it. */}
          <div className="mt-4 flex items-center justify-between gap-4">
            <p className={`cv-wide text-[2.75rem] leading-none ${c.net > 0 ? "cv-up" : c.net < 0 ? "cv-down" : ""}`}>
              {c.mine.length === 0 ? "" : c.net === 0 ? "±0" : signedChips(c.net)}
            </p>
            <div className="flex items-center gap-2" aria-label={t.rank(c.rank.was, c.rank.now)}>
              {moved !== 0 && (
                <span className={`cv-wide flex items-center gap-1 text-2xl leading-none ${moved > 0 ? "cv-up" : "cv-down"}`}>
                  <Trend dir={moved > 0 ? "up" : "down"} size={18} />
                  {Math.abs(moved)}
                </span>
              )}
              <Medal place={c.rank.now} size={38} />
            </div>
          </div>

          {c.mine.length > 0 && (
            <ul className="mt-4 divide-y divide-[var(--cv-line)] border-t border-[var(--cv-line)]">
              {c.mine.map((b) => {
                const team = b.side === "home" ? b.game.home! : b.game.away!;
                return (
                  <li key={b.id} className="flex items-center gap-3 py-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white">
                      <TeamLogo team={team} size={28} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="cv-num text-sm leading-tight font-bold break-words">
                        {team.abbr || team.short} {formatLine(b.line)}
                      </p>
                      <p className="cv-num mt-0.5 text-xs text-[var(--cv-dim)]">
                        {b.side === "home" ? `${b.game.homeScore}–${b.game.awayScore}` : `${b.game.awayScore}–${b.game.homeScore}`}
                      </p>
                    </div>
                    <BetAmount bet={b} />
                  </li>
                );
              })}
            </ul>
          )}

          {(c.best || c.beat) && (
            <ul className="mt-3 space-y-2 rounded-xl bg-[var(--cv-panel-2)] p-3">
              {c.best && (
                <li className="flex items-center gap-2.5 text-sm">
                  <Avatar userId={c.best.userId} avatarAt={c.best.avatarAt} name={c.best.name} color={c.best.color} size={26} />
                  <span className="min-w-0 flex-1 font-semibold break-words">{c.best.me ? t.you : c.best.name}</span>
                  <span className="cv-label">{t.best}</span>
                  <span className="cv-wide cv-up w-14 text-right">{signedChips(c.best.net)}</span>
                </li>
              )}
              {c.beat && (
                <li className="flex items-center gap-2.5 text-sm">
                  <Avatar userId={c.beat.userId} avatarAt={c.beat.avatarAt} name={c.beat.name} color={c.beat.color} size={26} />
                  <span className="min-w-0 flex-1 font-semibold break-words">{c.beat.me ? t.you : c.beat.name}</span>
                  <span className="cv-label">{t.beat}</span>
                  <span className="cv-wide cv-down w-14 text-right">{t.by(c.beat.points)}</span>
                </li>
              )}
            </ul>
          )}
        </div>

        {/* The way out never scrolls away. */}
        <div className="border-t border-[var(--cv-line)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-5">
          {pick && pick.open > 0 ? (
            <Link href={pick.href} onClick={close} className="cv-btn min-h-12 w-full">
              {t.pick(pick.open)}
            </Link>
          ) : (
            <button onClick={close} className="cv-btn min-h-12 w-full">
              {t.done}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

