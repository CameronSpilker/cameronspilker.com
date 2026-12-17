"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { formatLine, signedChips } from "@/lib/covered/lines";
import type { LeagueCatchUp } from "@/lib/covered/server/view";
import { Avatar } from "./Avatar";
import { BetAmount } from "./BetStub";
import { LocalTime } from "./LocalTime";
import { StatusTag } from "./StatusTag";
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
 * page back: your net and where it moved you, each of your results with the
 * final, and a line or two about the rest of the league.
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
  const dir = c.rank.now < c.rank.was ? "up" : c.rank.now > c.rank.was ? "down" : "even";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t.title}>
      <button aria-label={t.close} className="absolute inset-0 bg-black/60" onClick={close} />
      <div className="cv-panel relative flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[1.5rem] rounded-b-none sm:rounded-[1.5rem]">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-4 sm:px-5 sm:pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="cv-wide text-xl leading-tight uppercase">{t.title}</h2>
              <p className="cv-label mt-1 leading-snug">
                {t.since} <LocalTime iso={c.since} /> · {t.games(c.games)}
              </p>
            </div>
            <button onClick={close} className="cv-icon-btn shrink-0" aria-label={t.close}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* The headline: what you made, and where it put you. */}
          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            {c.mine.length > 0 ? (
              <div>
                <p className="cv-label">{t.net}</p>
                <p className={`cv-wide text-[2.5rem] leading-none ${c.net > 0 ? "cv-up" : c.net < 0 ? "cv-down" : ""}`}>
                  {c.net === 0 ? "±0" : signedChips(c.net)}
                </p>
              </div>
            ) : (
              <p className="max-w-[15rem] text-sm text-[var(--cv-dim)]">{t.noBets}</p>
            )}
            <span className="cv-pill inline-flex items-center gap-1.5 bg-[var(--cv-gold)] text-[0.875rem] text-[var(--cv-ink)]">
              <Trend dir={dir} size={13} />
              {t.rank(c.rank.was, c.rank.now, c.rank.of)}
            </span>
          </div>

          {c.mine.length > 0 && (
            <ul className="mt-4 divide-y divide-[var(--cv-line)] border-t border-[var(--cv-line)]">
              {c.mine.map((b) => {
                const team = b.side === "home" ? b.game.home! : b.game.away!;
                const how =
                  b.points === null ? null : b.points > 0 ? t.covered(b.points) : b.points < 0 ? t.missed(b.points) : t.onNumber;
                return (
                  <li key={b.id} className="flex items-center gap-3 py-3">
                    <TeamLogo team={team} size={30} />
                    <div className="min-w-0 flex-1">
                      <p className="cv-num text-sm leading-tight font-bold break-words">
                        {team.short} {formatLine(b.line)}
                      </p>
                      <p className="cv-num mt-0.5 text-xs leading-snug text-[var(--cv-dim)]">
                        {b.game.away!.abbr} {b.game.awayScore} · {b.game.home!.abbr} {b.game.homeScore}
                        {how && <span className="block">{how}</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusTag status={b.status}>{copy.bets[b.status]}</StatusTag>
                      <BetAmount bet={b} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {(c.best || c.beat) && (
            <section className="mt-4 rounded-xl bg-[var(--cv-panel-2)] p-3">
              <h3 className="cv-label">{t.league}</h3>
              <ul className="mt-2 space-y-2.5">
                {c.best && (
                  <li className="flex items-center gap-2.5 text-sm leading-snug">
                    <Avatar userId={c.best.userId} avatarAt={c.best.avatarAt} name={c.best.name} color={c.best.color} size={26} />
                    <span className="min-w-0">{t.best(c.best.name, signedChips(c.best.net), c.best.me)}</span>
                  </li>
                )}
                {c.beat && (
                  <li className="flex items-center gap-2.5 text-sm leading-snug">
                    <Avatar userId={c.beat.userId} avatarAt={c.beat.avatarAt} name={c.beat.name} color={c.beat.color} size={26} />
                    <span className="min-w-0">{t.beat(c.beat.name, c.beat.team, c.beat.points, c.beat.me)}</span>
                  </li>
                )}
              </ul>
            </section>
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

