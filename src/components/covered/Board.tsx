"use client";

import { useState } from "react";
import { covered as copy } from "@/content/covered";
import { chips, formatLine, sideLine } from "@/lib/covered/lines";
import type { BetStatus, Game, Side, Team } from "@/lib/covered/types";
import { cancelBetAction } from "@/app/covered/actions";
import { BetSlip } from "./BetSlip";
import { LocalTime } from "./LocalTime";
import { TeamLogo } from "./TeamLogo";
import { Avatar } from "./Avatar";
import { StatusTag } from "./StatusTag";

export type BoardBet = {
  id: string;
  gameId: string;
  side: Side;
  line: number;
  stake: number;
  status: BetStatus;
  paid: number | null;
  mine: boolean;
  who: { userId: string; name: string; avatarAt: string | null; color: string | null };
};

/**
 * Every game in the slate, grouped by round, with a tap on either side opening
 * the bet slip. Games show your own bets always, and everyone's once betting
 * has closed.
 */
export function Board({
  league,
  games,
  bets,
  balance,
  now,
}: {
  league: string;
  games: (Game & { lineManual: boolean })[];
  bets: BoardBet[];
  balance: number;
  /** Server time, so open or closed reads the same on both sides of hydration. */
  now: number;
}) {
  const [slip, setSlip] = useState<{ game: Game; side: Side } | null>(null);
  const rounds: { name: string; games: typeof games }[] = [];
  for (const g of games) {
    const key = g.round.split(" · ")[0];
    const last = rounds[rounds.length - 1];
    if (last && last.name === key) last.games.push(g);
    else rounds.push({ name: key, games: [g] });
  }

  return (
    <div className="space-y-8">
      {rounds.map((r) => (
        <section key={r.name}>
          <h3 className="cv-label mb-3">{r.name}</h3>
          <div className="space-y-3">
            {r.games.map((g) => (
              <GameCard
                key={g.id}
                league={league}
                game={g}
                bets={bets.filter((b) => b.gameId === g.id)}
                now={now}
                canBet={balance > 0}
                onPick={(side) => setSlip({ game: g, side })}
              />
            ))}
          </div>
        </section>
      ))}
      {slip && <BetSlip league={league} game={slip.game} side={slip.side} balance={balance} onClose={() => setSlip(null)} />}
    </div>
  );
}

function GameCard({
  league,
  game,
  bets,
  now,
  canBet,
  onPick,
}: {
  league: string;
  game: Game & { lineManual: boolean };
  bets: BoardBet[];
  now: number;
  canBet: boolean;
  onPick: (side: Side) => void;
}) {
  const t = copy.game;
  const ready = game.home !== null && game.away !== null;
  const open = ready && game.state === "pre" && game.homeLine !== null && Date.parse(game.kickoff) > now;
  const scored = game.state === "in" || game.state === "post";
  const bowl = game.round.split(" · ")[1];
  const mine = bets.filter((b) => b.mine);
  const theirs = bets.filter((b) => !b.mine);

  const status =
    game.state === "post" ? (
      <StatusTag status="final">{t.final}</StatusTag>
    ) : game.state === "in" ? (
      <StatusTag status="live">{t.live}</StatusTag>
    ) : game.state === "void" ? (
      <StatusTag status="void">{t.void}</StatusTag>
    ) : !ready ? null : game.homeLine === null ? (
      <span className="cv-label">{t.noLine}</span>
    ) : !open ? (
      <span className="cv-label">{t.closed}</span>
    ) : null;

  return (
    <article className={`cv-panel ${ready ? "p-3 sm:p-4" : "px-3 py-2.5 opacity-80 sm:px-4"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--cv-dim)]">
        <span>
          <LocalTime iso={game.kickoff} />
          {game.network ? ` · ${game.network}` : ""}
          {bowl ? ` · ${bowl}` : ""}
        </span>
        {status}
      </div>

      {!ready ? (
        <div className="mt-2 flex items-center gap-3 px-1">
          {(["away", "home"] as const).map((sd, i) => (
            <span key={sd} className="flex min-w-0 items-center gap-2">
              {i === 1 && <span className="text-xs text-[var(--cv-dim)]">{copy.home.at}</span>}
              <TeamLogo team={game[sd]} size={24} />
              <span className="truncate text-sm font-semibold">{game[sd]?.short ?? t.tbd}</span>
            </span>
          ))}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["away", "home"] as const).map((sd) => {
            const line = game.homeLine === null ? null : sideLine(game.homeLine, sd);
            const score = scored ? (sd === "home" ? game.homeScore : game.awayScore) : null;
            const picked = mine.some((b) => b.side === sd);
            return open && canBet ? (
              <button key={sd} onClick={() => onPick(sd)} data-picked={picked} className="cv-side text-left" style={teamVar(game[sd])}>
                <SideBody team={game[sd]} line={line} score={null} />
              </button>
            ) : (
              <SideBox key={sd} team={game[sd]} line={line} score={score} picked={picked} />
            );
          })}
        </div>
      )}

      {open && game.lineManual && <p className="mt-2 px-1 text-[0.6875rem] text-[var(--cv-dim)]">{t.manualLine}</p>}

      {mine.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-[var(--cv-line)] pt-3">
          {mine.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-2 px-1 text-sm">
              <span className="cv-label">{t.yours}</span>
              <BetLine bet={b} game={game} />
              {b.status === "open" && open && (
                <form action={cancelBetAction} className="ml-auto">
                  <input type="hidden" name="league" value={league} />
                  <input type="hidden" name="bet" value={b.id} />
                  <button className="cv-btn-ghost min-h-9 px-3 py-1 text-xs">{copy.bets.takeBack}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {theirs.length > 0 && (
        <div className="mt-3 border-t border-[var(--cv-line)] pt-3">
          <p className="cv-label px-1">{t.theirs}</p>
          <ul className="mt-2 space-y-1.5">
            {theirs.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-2 px-1 text-sm">
                <Avatar userId={b.who.userId} avatarAt={b.who.avatarAt} name={b.who.name} color={b.who.color} size={22} />
                <span className="font-semibold">{b.who.name}</span>
                <BetLine bet={b} game={game} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

export function BetLine({
  bet,
  game,
}: {
  bet: Pick<BoardBet, "side" | "line" | "stake" | "status" | "paid">;
  game: Pick<Game, "home" | "away">;
}) {
  const team = bet.side === "home" ? game.home : game.away;
  return (
    <>
      <span className="cv-num">
        {chips(bet.stake)} {copy.bets.on} <span className="font-semibold">{team?.short ?? "?"}</span> {formatLine(bet.line)}
      </span>
      <StatusTag status={bet.status}>{copy.bets[bet.status]}</StatusTag>
      {bet.status !== "open" && bet.paid !== null && bet.paid > 0 && (
        <span className="cv-num text-xs text-[var(--cv-dim)]">{copy.bets.paid(chips(bet.paid))}</span>
      )}
    </>
  );
}

function teamVar(team: Team | null) {
  return { ["--team" as string]: team?.color ? `#${team.color}` : undefined };
}

function SideBox({
  team,
  line,
  score,
  picked = false,
}: {
  team: Team | null;
  line: number | null;
  score: number | null;
  picked?: boolean;
}) {
  return (
    <div className="cv-side" data-picked={picked} style={teamVar(team)}>
      <SideBody team={team} line={line} score={score} />
    </div>
  );
}

function SideBody({ team, line, score }: { team: Team | null; line: number | null; score: number | null }) {
  return (
    <div className="flex items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3">
      <TeamLogo team={team} size={score !== null ? 30 : 36} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold leading-tight">
          {team?.rank && (
            <span className={`cv-num mr-1 text-xs font-normal text-[var(--cv-dim)] ${score !== null ? "hidden sm:inline" : ""}`}>
              {team.rank}
            </span>
          )}
          {team?.short ?? copy.game.tbd}
        </p>
        {line !== null && score === null && <p className="cv-num text-sm text-[var(--cv-accent)]">{formatLine(line)}</p>}
      </div>
      {score !== null && <span className="cv-num text-2xl font-bold">{score}</span>}
    </div>
  );
}
