import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { formatLine, sideLine } from "@/lib/covered/lines";
import type { Game } from "@/lib/covered/types";
import { TeamLogo } from "./TeamLogo";
import { LocalTime } from "./LocalTime";
import { Countdown } from "./Countdown";
import { StatusTag } from "./StatusTag";
import { BetAmount, teamHex } from "./BetStub";

type MyBet = { id: string; gameId: string; side: "home" | "away"; line: number; stake: number; status: "open" | "won" | "lost" | "push" | "void"; paid: number | null };

/**
 * Games still open that you have not picked yet, soonest first. Each shows
 * both teams and their lines, and one Bet button that opens the slip for the
 * game, where you pick the team.
 */
export function PickList({ league, games, now }: { league: string; games: Game[]; now: number }) {
  return (
    <ul className="space-y-3">
      {games.map((g) => (
        <li key={g.id} className="cv-panel overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5">
            <span className="cv-label min-w-0 leading-snug">
              <LocalTime iso={g.kickoff} />
              {g.network ? ` · ${g.network}` : ""}
            </span>
            <Countdown iso={g.kickoff} now={now} className="cv-pill shrink-0 bg-[var(--cv-loss-solid)] text-white" />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 px-2.5">
            {(["away", "home"] as const).map((sd) => {
              const t = g[sd]!;
              const line = sideLine(g.homeLine ?? 0, sd);
              return (
                <div
                  key={sd}
                  className={`flex items-center gap-2 rounded-xl border-t-[5px] bg-[var(--cv-panel-2)] p-2.5 ${sd === "home" ? "flex-row-reverse text-right" : ""}`}
                  style={{ borderTopColor: teamHex(t) }}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white">
                    <TeamLogo team={t} size={28} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="cv-wide block truncate text-sm uppercase">{t.abbr || t.short}</span>
                    <span className="cv-num block text-sm font-bold">{formatLine(line)}</span>
                  </span>
                </div>
              );
            })}
          </div>
          <div className="px-2.5 pt-2 pb-2.5">
            <Link href={`/covered/l/${league}?bet=${g.id}`} className="cv-bet min-h-11 text-base">
              {copy.game.bet}
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The games that ended most recently, with how your bet on each went. */
export function LatestFinals({ games, myBets }: { games: Game[]; myBets: MyBet[] }) {
  return (
    <ul className="cv-panel divide-y divide-[var(--cv-line)] px-4">
      {games.map((g) => {
        const mine = myBets.filter((b) => b.gameId === g.id && b.status !== "open");
        const winner = (g.homeScore ?? 0) > (g.awayScore ?? 0) ? "home" : (g.awayScore ?? 0) > (g.homeScore ?? 0) ? "away" : null;
        return (
          <li key={g.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1 space-y-1">
              {(["away", "home"] as const).map((sd) => (
                <p key={sd} className={`flex items-center gap-2 ${winner && winner !== sd ? "opacity-55" : ""}`}>
                  <TeamLogo team={g[sd]} size={20} />
                  <span className="cv-num truncate text-sm font-bold">{g[sd]?.abbr || g[sd]?.short}</span>
                  <span className="cv-wide ml-auto text-base">{sd === "home" ? g.homeScore : g.awayScore}</span>
                </p>
              ))}
            </div>
            <div className="flex w-28 shrink-0 flex-col items-end gap-1 border-l border-[var(--cv-line)] pl-3">
              {mine.length === 0 ? (
                <span className="cv-label">{copy.home.noBet}</span>
              ) : (
                mine.map((b) => (
                  <span key={b.id} className="flex flex-col items-end gap-0.5">
                    <StatusTag status={b.status}>{copy.bets[b.status]}</StatusTag>
                    <BetAmount bet={b} />
                  </span>
                ))
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
