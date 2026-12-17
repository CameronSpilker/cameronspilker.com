"use client";

import { useEffect, useState } from "react";
import { covered as copy } from "@/content/covered";
import { formatLine, sideLine } from "@/lib/covered/lines";
import { pickSplit } from "@/lib/covered/visual";
import type { BetStatus, Game, Side, Team } from "@/lib/covered/types";
import { cancelBetAction } from "@/app/covered/actions";
import { BetSlip } from "./BetSlip";
import { LocalTime } from "./LocalTime";
import { TeamLogo } from "./TeamLogo";
import { Avatar } from "./Avatar";
import { StatusTag } from "./StatusTag";
import { lockStage } from "@/lib/covered/kickoff";
import { BetTime, ClosesPill, LockFrame, LockStrip, Shut } from "./Closes";
import { useClock } from "./useClock";
import { TOUR_SLIP } from "./Tour";
import { ChipStack } from "./Chips";
import { BetAmount, inkOn, teamHex } from "./BetStub";
import { Matchup } from "./Matchup";
import { Undo } from "./Icons";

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

type BoardGame = Game & { lineManual: boolean };

/**
 * Every game in the slate as a ticket, grouped by round. One Bet button under
 * each open ticket opens the slip, where you pick the team. Your own picks sit on the stub;
 * everyone else's show as a split bar once the game kicks off, and only as a
 * count before then.
 */
export function Board({
  league,
  games,
  bets,
  tickets,
  balance,
  startingChips,
  now,
  initialPick,
  span,
}: {
  league: string;
  games: BoardGame[];
  bets: BoardBet[];
  /** Bets per game, all players, no sides: what can be shown before kickoff. */
  tickets: Record<string, number>;
  balance: number;
  startingChips: number;
  /** Server time, so open or closed reads the same on both sides of hydration. */
  now: number;
  /** Open the slip on this game straight away (a link from the home screen), with a team already picked if it names one. */
  initialPick?: { gameId: string; side: Side | null };
  /** For a long slate, the days the board covers, said above it. */
  span?: { back: number; ahead: number };
}) {
  // Ticks, so a ticket gets louder and then locks without waiting for a refresh.
  const clock = useClock(now);
  const [slip, setSlip] = useState<{ game: Game; side: Side | null } | null>(() => {
    const g = initialPick && games.find((x) => x.id === initialPick.gameId);
    const open = g && g.home && g.away && g.state === "pre" && g.homeLine !== null && Date.parse(g.kickoff) > now;
    return open && balance > 0 ? { game: g, side: initialPick.side } : null;
  });

  // The tour opens the slip on the first open game to show it, and closes it
  // again. Nothing is placed: the tour covers the slip and catches every tap,
  // so it opens even with no chips left (all of them riding, say).
  useEffect(() => {
    const onTour = (e: Event) => {
      if (!(e as CustomEvent<{ open: boolean }>).detail.open) return setSlip(null);
      const g = games.find((x) => x.home && x.away && x.state === "pre" && x.homeLine !== null && Date.parse(x.kickoff) > Date.now());
      if (g) setSlip({ game: g, side: null });
    };
    window.addEventListener(TOUR_SLIP, onTour);
    return () => window.removeEventListener(TOUR_SLIP, onTour);
  }, [games]);

  // Once the slip has opened from a link, drop the link's query, so a reload
  // or a refresh does not open it again.
  useEffect(() => {
    if (initialPick) window.history.replaceState(null, "", window.location.pathname);
  }, [initialPick]);
  const rounds: { name: string; games: BoardGame[] }[] = [];
  for (const g of games) {
    const key = g.round.split(" · ")[0];
    const last = rounds[rounds.length - 1];
    if (last && last.name === key) last.games.push(g);
    else rounds.push({ name: key, games: [g] });
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1 text-sm text-[var(--cv-dim)]">
        {span && <p>{copy.game.window(span.back, span.ahead)}</p>}
        <p>{copy.game.chanceNote}</p>
      </div>
      {rounds.length === 0 && <p className="cv-panel p-5 text-sm text-[var(--cv-dim)]">{copy.game.none}</p>}
      {rounds.map((r) => (
        <section key={r.name}>
          <h3 className="cv-label mb-3 flex items-center gap-3">
            {r.name}
            <span className="h-px flex-1 bg-[var(--cv-line)]" />
          </h3>
          <div className="space-y-5">
            {r.games.map((g) => (
              <GameTicket
                key={g.id}
                league={league}
                game={g}
                bets={bets.filter((b) => b.gameId === g.id)}
                tickets={tickets[g.id] ?? 0}
                startingChips={startingChips}
                now={clock}
                canBet={balance > 0}
                onBet={() => setSlip({ game: g, side: null })}
              />
            ))}
          </div>
        </section>
      ))}
      {slip && (
        <BetSlip
          league={league}
          game={slip.game}
          side={slip.side}
          balance={balance}
          startingChips={startingChips}
          now={clock}
          onClose={() => setSlip(null)}
        />
      )}
    </div>
  );
}

function GameTicket({
  league,
  game,
  bets,
  tickets,
  startingChips,
  now,
  canBet,
  onBet,
}: {
  league: string;
  game: BoardGame;
  bets: BoardBet[];
  tickets: number;
  startingChips: number;
  now: number;
  canBet: boolean;
  onBet: () => void;
}) {
  const t = copy.game;
  const ready = game.home !== null && game.away !== null;
  const stage = lockStage(Date.parse(game.kickoff), now);
  const kicked = stage === "closed" || game.state !== "pre";
  const open = ready && game.state === "pre" && game.homeLine !== null && !kicked;
  const scored = game.state === "in" || game.state === "post";
  const bowl = game.round.split(" · ")[1];
  const mine = bets.filter((b) => b.mine);
  const everyone = bets.filter((b) => b.status !== "void");

  const status =
    game.state === "post" ? (
      <StatusTag status="final">{t.final}</StatusTag>
    ) : game.state === "in" ? (
      <StatusTag status="live">{t.live}</StatusTag>
    ) : game.state === "void" ? (
      <StatusTag status="void">{t.void}</StatusTag>
    ) : !ready ? null : game.homeLine === null ? (
      <span className="cv-label">{t.noLine}</span>
    ) : (
      <ClosesPill kickoff={game.kickoff} now={now} stage={open ? stage : "closed"} />
    );

  const meta = (
    <div className="mb-2 flex items-center justify-between gap-2 px-1">
      <span className="cv-label min-w-0 leading-snug">
        <LocalTime iso={game.kickoff} />
        {game.network ? ` · ${game.network}` : ""}
        {bowl ? ` · ${bowl}` : ""}
      </span>
      {status}
    </div>
  );

  if (!ready) {
    return (
      <article>
        {meta}
        <div className="cv-panel cv-ticket grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-5 py-3 opacity-90">
          {(["away", "home"] as const).map((sd, i) => (
            <span key={sd} className={`flex min-w-0 items-center gap-2 ${i === 1 ? "col-start-3 flex-row-reverse text-right" : ""}`}>
              <TeamLogo team={game[sd]} size={30} />
              <span className="cv-wide min-w-0 text-sm leading-tight break-words uppercase">{game[sd]?.short ?? t.tbd}</span>
            </span>
          ))}
          <span className="cv-num col-start-2 row-start-1 text-xs text-[var(--cv-dim)]">{copy.home.at}</span>
        </div>
      </article>
    );
  }

  const split = pickSplit(everyone);
  const showPicks = kicked ? everyone.length > 0 : tickets > 0;

  return (
    <article data-tour-game={open ? "" : undefined}>
      {meta}
      <LockFrame stage={open ? stage : "closed"}>
        <div className={`cv-panel relative overflow-hidden ${mine.length > 0 ? "rounded-b-none" : ""}`}>
          {/* Before kickoff, the matchup and who the spread favours; after, the score. */}
          {game.state === "pre" ? (
            <div className={kicked ? "cv-locked" : ""}>
              <Matchup game={game} picked={mine.filter((b) => b.status !== "void").map((b) => b.side)} />
              {kicked && <span className="cv-stamp">{t.stamp}</span>}
            </div>
          ) : (
            <div className="grid grid-cols-2">
              {(["away", "home"] as const).map((sd) => {
                const team = game[sd]!;
                const line = game.homeLine === null ? null : sideLine(game.homeLine, sd);
                const score = scored ? (sd === "home" ? game.homeScore : game.awayScore) : null;
                const other = scored ? (sd === "home" ? game.awayScore : game.homeScore) : null;
                const lost = game.state === "post" && score !== null && other !== null && score < other;
                const picked = mine.some((b) => b.side === sd && b.status !== "void");
                return <Half key={sd} team={team} side={sd} line={line} score={score} lost={lost} picked={picked} />;
              })}
            </div>
          )}

          {/* Kicked off, but the feed has not said live yet: the Bet button's place, shut. */}
          {game.state === "pre" && kicked && <Shut />}
          {game.state === "pre" && !kicked && !(open && canBet) && <div className="h-4" />}
          {open && canBet && (
            <div className={`px-3.5 pb-3.5 ${game.state === "pre" ? "pt-4" : ""}`}>
              <button onClick={onBet} className="cv-bet min-h-12 text-base" data-more={mine.some((b) => b.status !== "void")}>
                {mine.some((b) => b.status !== "void") ? t.betMore : t.bet}
                <BetTime kickoff={game.kickoff} now={now} stage={stage} />
              </button>
            </div>
          )}

          {showPicks && (
            <div className="px-4 pt-1 pb-3.5">
              {kicked ? (
                <Picks game={game} bets={everyone} split={split} />
              ) : (
                <p className="cv-label normal-case tracking-normal">{t.tickets(tickets)}</p>
              )}
            </div>
          )}
          {open && game.lineManual && <p className="px-4 pb-3 text-[0.6875rem] text-[var(--cv-dim)]">{t.manualLine}</p>}
          {open && mine.length === 0 && <LockStrip stage={stage} />}
        </div>

        {mine.length > 0 && (
          <div className="cv-panel overflow-hidden rounded-t-none shadow-none">
            <div className="cv-perf mx-4" />
            <ul className="divide-y divide-[var(--cv-line)] px-4">
              {mine.map((b) => {
                const team = b.side === "home" ? game.home! : game.away!;
                return (
                  <li key={b.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-2 py-3">
                    <span className="cv-pill text-white" style={{ backgroundColor: teamHex(team) }}>
                      {t.yours}
                    </span>
                    <span className="cv-num text-sm font-bold">
                      {team.abbr || team.short} {formatLine(b.line)}
                    </span>
                    <span className="ml-auto flex items-center gap-2">
                      {b.status === "open" && <ChipStack amount={b.stake} startingChips={startingChips} scale={0.45} />}
                      <BetAmount bet={b} />
                    </span>
                    {b.status === "open" && open && (
                      <form action={cancelBetAction} className="flex w-full justify-end">
                        <input type="hidden" name="league" value={league} />
                        <input type="hidden" name="bet" value={b.id} />
                        <button className="cv-btn-ghost min-h-10 border-2 py-1.5 text-[0.8125rem]">
                          <Undo size={13} /> {copy.bets.takeBack}
                        </button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
            {open && <LockStrip stage={stage} />}
          </div>
        )}
      </LockFrame>
    </article>
  );
}

/**
 * One half of a ticket: the team's colour across the top with its line or
 * score, then its name. Long names wrap to a second line rather than being cut
 * off.
 */
function Half({
  team,
  side,
  line,
  score,
  lost,
  picked,
}: {
  team: Team;
  side: Side;
  line: number | null;
  score: number | null;
  lost: boolean;
  picked: boolean;
}) {
  const home = side === "home";
  const hex = teamHex(team);
  return (
    <div className={`relative flex h-full flex-col ${home ? "text-right" : ""}`}>
      {picked && <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 ring-[3px] ring-[var(--cv-gold)] ring-inset" />}
      <div
        className={`flex h-[4.25rem] items-center justify-between gap-2 px-3.5 ${home ? "flex-row-reverse" : ""}`}
        style={{ backgroundColor: hex, color: inkOn(hex) }}
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white">
          <TeamLogo team={team} size={34} />
        </span>
        {score !== null ? (
          <span className={`cv-wide text-[2.5rem] leading-none ${lost ? "opacity-50" : ""}`}>{score}</span>
        ) : line !== null ? (
          <span className="cv-pill bg-[var(--cv-cream)] text-[0.875rem] text-[var(--cv-ink)]">{formatLine(line)}</span>
        ) : null}
      </div>
      <p className={`cv-wide line-clamp-2 px-3.5 pt-2.5 pb-3 text-base leading-tight break-words uppercase sm:text-lg ${lost ? "opacity-55" : ""}`}>
        {team.short}
        {team.rank && <span className="cv-num ml-1.5 align-middle text-xs font-normal normal-case text-[var(--cv-dim)]">#{team.rank}</span>}
      </p>
    </div>
  );
}

/** Who took which side, once it is no secret: a split bar and the faces under it. */
function Picks({ game, bets, split }: { game: Game; bets: BoardBet[]; split: ReturnType<typeof pickSplit> }) {
  const sides = (["away", "home"] as const).map((sd) => ({
    sd,
    n: split[sd],
    hex: teamHex(game[sd]),
    people: bets.filter((b) => b.side === sd),
  }));
  const total = split.away + split.home;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="cv-label">{copy.game.theirs}</span>
        <span className="cv-num text-xs text-[var(--cv-dim)]">
          {split.away} · {split.home}
        </span>
      </div>
      <div className="mt-1.5 flex h-3 gap-0.5 overflow-hidden rounded-full bg-[var(--cv-panel-2)]">
        {sides.map(
          (s) => s.n > 0 && <span key={s.sd} style={{ flexGrow: s.n / Math.max(1, total), backgroundColor: s.hex }} title={`${s.n}`} />,
        )}
      </div>
      <div className="mt-2 flex justify-between">
        {sides.map((s) => (
          <span key={s.sd} className={`flex ${s.sd === "home" ? "flex-row-reverse" : ""}`}>
            {s.people.slice(0, 6).map((b) => (
              <span key={b.id} className={`rounded-full ring-2 ring-[var(--cv-cream)] ${s.sd === "home" ? "-ml-1.5" : "-mr-1.5"}`}>
                <Avatar userId={b.who.userId} avatarAt={b.who.avatarAt} name={b.who.name} color={b.who.color} size={28} />
              </span>
            ))}
            {s.people.length > 6 && <span className="cv-num self-center px-2 text-xs text-[var(--cv-dim)]">+{s.people.length - 6}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
