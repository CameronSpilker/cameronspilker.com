"use client";

import { useState } from "react";
import { covered as copy } from "@/content/covered";
import { chips, formatLine } from "@/lib/covered/lines";
import { reveal } from "@/lib/covered/recap";
import type { Game } from "@/lib/covered/types";
import { Avatar } from "./Avatar";
import { BetAmount, inkOn, teamHex } from "./BetStub";
import { TeamLogo } from "./TeamLogo";
import { LocalTime } from "./LocalTime";
import { StatusTag } from "./StatusTag";
import type { BoardBet } from "./Board";

/** Rows shown before "Show all": enough for most leagues to need no tap. */
const FIRST = 6;

/**
 * A game's picks once it kicks off, on a ticket: a bar split by chips in the
 * two teams' colours, each side's players and chips under it, then everyone's
 * pick, one row each, with what it stakes or what it made. Someone alone
 * against the rest gets a line of their own.
 */
export function Reveal({ game, bets }: { game: Game; bets: BoardBet[] }) {
  const t = copy.reveal;
  const [all, setAll] = useState(false);
  const r = reveal(bets);
  if (r.people === 0 || !game.home || !game.away) return null;

  const sides = [r.away, r.home].map((s) => ({ ...s, team: game[s.side]!, hex: teamHex(game[s.side]) }));
  const rows = [...r.away.bets, ...r.home.bets].sort((a, b) => Number(b.mine) - Number(a.mine) || b.stake - a.stake || a.id.localeCompare(b.id));
  const shown = all ? rows : rows.slice(0, FIRST);
  const alone = r.alone && bets.find((b) => b.who.userId === r.alone!.userId);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="cv-label">{t.title}</span>
        <span className="cv-num text-xs text-[var(--cv-dim)]">{t.summary(r.people, chips(r.chips))}</span>
      </div>

      <div className="mt-2 flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-[var(--cv-panel-2)]" aria-hidden="true">
        {sides.map((s) => s.chips > 0 && <span key={s.side} style={{ flexGrow: s.chips, backgroundColor: s.hex }} />)}
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-3">
        {sides.map((s) => (
          <p key={s.side} className={`min-w-0 leading-tight ${s.side === "home" ? "text-right" : ""}`}>
            <span className="cv-num block text-sm font-bold break-words">{s.team.abbr || s.team.short}</span>
            <span className="cv-num block text-xs text-[var(--cv-dim)]">
              {t.side(s.people)} · {chips(s.chips)}
            </span>
          </p>
        ))}
      </div>

      <ul className="mt-2 divide-y divide-[var(--cv-line)]">
        {shown.map((b) => {
          const team = game[b.side]!;
          const hex = teamHex(team);
          return (
            <li key={b.id} className="flex items-center gap-2.5 py-2">
              <Avatar userId={b.who.userId} avatarAt={b.who.avatarAt} name={b.who.name} color={b.who.color} size={28} />
              <span className={`min-w-0 flex-1 text-sm leading-tight break-words ${b.mine ? "font-extrabold" : "font-semibold"}`}>
                {b.mine ? t.you : b.who.name.split(" ")[0]}
              </span>
              <span className="cv-pill shrink-0 text-[0.75rem]" style={{ backgroundColor: hex, color: inkOn(hex) }}>
                {team.abbr || team.short} {formatLine(b.line)}
              </span>
              <span className="w-[4.5rem] shrink-0 text-right">
                {b.status === "open" ? <span className="cv-wide text-base">{chips(b.stake)}</span> : <BetAmount bet={b} />}
              </span>
            </li>
          );
        })}
      </ul>

      {rows.length > FIRST && (
        <button onClick={() => setAll(!all)} className="cv-btn-ghost mt-1 min-h-10 w-full py-1.5 text-[0.8125rem]">
          {all ? t.showFewer : t.showAll(rows.length)}
        </button>
      )}

      {alone && r.alone && (
        <p className="mt-2 rounded-lg border-l-4 border-[var(--cv-gold)] bg-[var(--cv-panel-2)] px-3 py-2 text-sm font-semibold leading-snug">
          {t.alone(alone.who.name.split(" ")[0], game[r.alone.side]!.short, alone.mine)}
        </p>
      )}
    </div>
  );
}

/**
 * A game that has kicked off, for the home screen: the two teams with the
 * score once there is one, then the league's picks on it.
 */
export function RevealCard({ game, bets }: { game: Game; bets: BoardBet[] }) {
  const t = copy.game;
  const scored = game.state === "in" || game.state === "post";
  return (
    <article className="cv-panel p-4 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="cv-label min-w-0 leading-snug">
          <LocalTime iso={game.kickoff} />
        </span>
        {game.state === "in" ? <StatusTag status="live">{t.live}</StatusTag> : <span className="cv-label">{t.stamp}</span>}
      </div>
      <div className="mt-2 mb-3 space-y-1.5">
        {(["away", "home"] as const).map((sd) => (
          <p key={sd} className="flex items-center gap-2.5">
            <TeamLogo team={game[sd]} size={26} />
            <span className="cv-wide min-w-0 flex-1 text-base leading-tight break-words uppercase">{game[sd]?.short}</span>
            {scored && <span className="cv-wide text-2xl leading-none">{sd === "home" ? game.homeScore : game.awayScore}</span>}
          </p>
        ))}
      </div>
      <div className="border-t border-[var(--cv-line)] pt-3">
        <Reveal game={game} bets={bets} />
      </div>
    </article>
  );
}
