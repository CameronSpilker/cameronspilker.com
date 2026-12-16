import { covered as copy } from "@/content/covered";
import type { Game } from "@/lib/covered/types";
import { TeamLogo } from "./TeamLogo";
import { StatusTag } from "./StatusTag";
import { BetAmount } from "./BetStub";

type MyBet = { id: string; gameId: string; side: "home" | "away"; line: number; stake: number; status: "open" | "won" | "lost" | "push" | "void"; paid: number | null };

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
