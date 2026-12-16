"use client";

import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { lockStage } from "@/lib/covered/kickoff";
import type { Game } from "@/lib/covered/types";
import { Matchup } from "./Matchup";
import { LocalTime } from "./LocalTime";
import { BetTime, ClosesPill, LockFrame, LockStrip } from "./Closes";
import { useClock } from "./useClock";

/**
 * Games still open that you have not picked yet, soonest first. Each shows
 * the matchup with a gauge of who the spread favours, and one Bet button that
 * opens the slip for the game, where you pick the team. A game gets louder as
 * its kickoff nears and drops off the list once it has kicked off.
 */
export function PickList({ league, games, now }: { league: string; games: Game[]; now: number }) {
  const clock = useClock(now);
  const open = games.filter((g) => lockStage(Date.parse(g.kickoff), clock) !== "closed");
  return (
    <ul className="space-y-4">
      {open.map((g) => {
        const stage = lockStage(Date.parse(g.kickoff), clock);
        return (
          <li key={g.id}>
            <LockFrame stage={stage}>
              <div className="cv-panel overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5">
                  <span className="cv-label min-w-0 leading-snug">
                    <LocalTime iso={g.kickoff} />
                    {g.network ? ` · ${g.network}` : ""}
                  </span>
                  <ClosesPill kickoff={g.kickoff} now={clock} stage={stage} />
                </div>
                <Matchup game={g} />
                <div className="px-3 pt-4 pb-3">
                  <Link href={`/covered/l/${league}?bet=${g.id}`} className="cv-bet min-h-11 text-base">
                    {copy.game.bet}
                    <BetTime kickoff={g.kickoff} now={clock} stage={stage} />
                  </Link>
                </div>
                <LockStrip stage={stage} />
              </div>
            </LockFrame>
          </li>
        );
      })}
    </ul>
  );
}
