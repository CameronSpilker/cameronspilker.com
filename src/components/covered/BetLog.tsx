import { covered as copy } from "@/content/covered";
import { chips, formatLine, signedChips } from "@/lib/covered/lines";
import type { BetStatus, Game, Side } from "@/lib/covered/types";
import { StatusTag } from "./StatusTag";
import { TeamLogo } from "./TeamLogo";
import { teamHex } from "./BetStub";

export type LogRow = {
  id: string;
  side: Side;
  line: number;
  stake: number;
  status: BetStatus;
  paid: number | null;
  game: Game;
  /** The league, when there is more than one to tell apart. */
  note?: string;
  /** Your running net once this bet settled. */
  running?: number;
};

/** The row's tint: green for a win, red for a loss, gold while it rides, plain otherwise. */
const TINT: Record<BetStatus, string> = {
  won: "var(--cv-win-solid)",
  lost: "var(--cv-loss-solid)",
  open: "var(--cv-gold-solid)",
  push: "var(--cv-push)",
  void: "var(--cv-push)",
};

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });

/**
 * Every pick as one line of a ledger, newest first: when, who, your side and
 * line, what you put down, how it went, and your running total after it.
 * Each row is tinted by its result, and the result is always a word as well.
 */
export function BetLog({ rows }: { rows: LogRow[] }) {
  const t = copy.myBets.log;
  return (
    <ol className="space-y-1.5">
      {rows.map((r) => {
        const team = r.side === "home" ? r.game.home : r.game.away;
        const other = r.side === "home" ? r.game.away : r.game.home;
        const net = (r.paid ?? 0) - r.stake;
        const scored = r.game.homeScore !== null && r.game.awayScore !== null && r.game.state !== "pre";
        const score = scored
          ? `${r.side === "home" ? r.game.homeScore : r.game.awayScore}-${r.side === "home" ? r.game.awayScore : r.game.homeScore}`
          : null;
        return (
          <li
            key={r.id}
            className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl border-l-4 px-3 py-2.5"
            style={{
              borderLeftColor: TINT[r.status],
              backgroundColor: `color-mix(in srgb, ${TINT[r.status]} ${r.status === "won" ? 22 : r.status === "lost" ? 30 : 10}%, transparent)`,
            }}
          >
            <TeamLogo team={team} size={30} />
            <div className="min-w-0">
              <p className="flex min-w-0 items-center gap-1.5">
                <span className="cv-pill shrink-0 text-white" style={{ backgroundColor: teamHex(team) }}>
                  {team?.abbr || team?.short} {formatLine(r.line)}
                </span>
                <span className="cv-num truncate text-xs text-[var(--cv-dim)]">
                  {t.vs} {other?.abbr || other?.short || copy.game.tbd}
                  {score && ` · ${score}`}
                </span>
              </p>
              <p className="cv-num mt-1 text-[0.6875rem] leading-snug text-[var(--cv-dim)]">
                {day.format(new Date(r.game.kickoff))} · {t.stake(chips(r.stake))}
                {r.note && ` · ${r.note}`}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              {r.status === "open" || r.status === "void" ? (
                <StatusTag status={r.status === "open" ? "open" : "final"}>{copy.bets[r.status]}</StatusTag>
              ) : (
                <span className={`cv-wide text-lg leading-none ${net > 0 ? "cv-up" : net < 0 ? "cv-down" : ""}`}>
                  <span className="sr-only">{copy.bets[r.status]} </span>
                  {net === 0 ? `±0` : signedChips(net)}
                </span>
              )}
              <span className="cv-num text-[0.625rem] text-[var(--cv-dim)] uppercase">
                {r.running === undefined ? (r.status === "open" ? t.pays(chips(r.stake * 2)) : copy.bets[r.status]) : t.total(signedChips(r.running))}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
