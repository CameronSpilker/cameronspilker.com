import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { Chip3D } from "./Chips";
import { Sparkline, type SparkPoint } from "./Sparkline";
import { InPlay, Trend } from "./Icons";

/**
 * How you are doing, before anything else: your chips in big type, up or
 * down and your place in the league as pills, your stack game by game as a
 * line, and what is riding.
 */
export function LeagueHero({
  balance,
  profit,
  rank,
  players,
  inPlay,
  wins,
  losses,
  streak,
  startingChips,
  spark,
}: {
  balance: number;
  profit: number;
  rank: number;
  players: number;
  inPlay: number;
  wins: number;
  losses: number;
  streak: { kind: "won" | "lost"; n: number } | null;
  startingChips: number;
  spark: SparkPoint[];
}) {
  const t = copy.league;
  return (
    <div data-tour="hero">
      <div data-tour="stack" className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Chip3D color="gold" size={50} />
          <p className="cv-wide truncate text-[2.625rem] leading-none min-[360px]:text-[3.25rem] sm:text-6xl">
            <span className="sr-only">{t.balance}: </span>
            {chips(balance)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className={`cv-pill ${profit > 0 ? "bg-[var(--cv-win-solid)] text-white" : profit < 0 ? "bg-[var(--cv-loss-solid)] text-white" : ""}`}>
            <Trend dir={profit > 0 ? "up" : profit < 0 ? "down" : "even"} size={11} /> {profit === 0 ? t.even : chips(Math.abs(profit))}
            <span className="sr-only"> {profit > 0 ? t.up : profit < 0 ? t.down : ""}</span>
          </span>
          <span className="cv-pill bg-[var(--cv-gold)] text-[var(--cv-ink)]">{t.rank(rank, players)}</span>
        </div>
      </div>

      <div className="mt-3" title={spark.length > 0 ? t.spark : t.sparkEmpty}>
        <Sparkline start={startingChips} points={spark} />
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <span className="cv-pill">
          <InPlay size={12} /> {t.inPlayPill(chips(inPlay))}</span>
        <span className="cv-pill">{t.recordPill(wins, losses)}</span>
        {streak && streak.n >= 2 && (
          <span className={`cv-pill ${streak.kind === "won" ? "cv-up" : "cv-down"}`}>{t.streak(streak.kind === "won", streak.n)}</span>
        )}
        {spark.length === 0 && <span className="cv-pill font-medium whitespace-normal text-[var(--cv-dim)]">{t.sparkEmpty}</span>}
      </div>
    </div>
  );
}
