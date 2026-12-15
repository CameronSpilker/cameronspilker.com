import { covered as copy } from "@/content/covered";
import { chips, formatLine, signedChips } from "@/lib/covered/lines";
import { coverMargin } from "@/lib/covered/visual";
import type { BetStatus, Game, Side, Team } from "@/lib/covered/types";
import { TeamLogo } from "./TeamLogo";
import { StatusTag } from "./StatusTag";
import { ChipStack } from "./Chips";
import { ArrowRight } from "./Icons";

/** A team's colour as CSS, with a neutral ink when ESPN has none. */
export function teamHex(team: Pick<Team, "color"> | null | undefined): string {
  return team?.color ? `#${team.color}` : "#3b372f";
}

/** Cream or ink, whichever reads on a team's colour. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170 ? "#1d1a14" : "#ffffff";
}

type StubBet = { id: string; side: Side; line: number; stake: number; status: BetStatus; paid: number | null };

/**
 * What a bet is worth, said in numbers and colour: an open bet shows its
 * stake and what it pays; a settled one shows what it made or lost.
 */
export function BetAmount({ bet, size = "sm" }: { bet: Pick<StubBet, "stake" | "status" | "paid">; size?: "sm" | "lg" }) {
  const big = size === "lg";
  if (bet.status === "open") {
    return (
      <span className={`cv-wide flex items-baseline gap-1.5 whitespace-nowrap ${big ? "text-2xl" : "text-base"}`}>
        <span>{chips(bet.stake)}</span>
        <ArrowRight size={12} className="self-center text-[var(--cv-dim)]" />
        <span className="cv-up">{chips(bet.stake * 2)}</span>
      </span>
    );
  }
  const net = (bet.paid ?? 0) - bet.stake;
  return (
    <span
      className={`cv-wide whitespace-nowrap ${big ? "text-[1.75rem]" : "text-base"} ${net > 0 ? "cv-up" : net < 0 ? "cv-down" : "text-[var(--cv-dim)]"}`}
    >
      {net === 0 ? "±0" : signedChips(net)}
    </span>
  );
}

/**
 * Where the final landed against a settled bet's line: miss on the left, cover
 * on the right, the line in the middle, and a dot for the result.
 */
export function ResultMeter({ bet, game }: { bet: StubBet; game: Game }) {
  if (game.homeScore === null || game.awayScore === null) return null;
  const { at, points } = coverMargin(bet.side, bet.line, game.homeScore, game.awayScore);
  const b = copy.bets;
  const dot = bet.status === "won" ? "var(--cv-win-solid)" : bet.status === "lost" ? "var(--cv-loss-solid)" : "var(--cv-push)";
  return (
    <div className="mt-3" role="img" aria-label={`${b.line(formatLine(bet.line))}, ${points > 0 ? b.cover : points < 0 ? b.miss : copy.bets.push}`}>
      <div className="relative h-2.5">
        <div className="absolute inset-y-0 left-0 w-1/2 rounded-l-full bg-[color-mix(in_srgb,var(--cv-loss-solid)_25%,transparent)]" />
        <div className="absolute inset-y-0 right-0 w-1/2 rounded-r-full bg-[color-mix(in_srgb,var(--cv-win-solid)_28%,transparent)]" />
        <div className="absolute -inset-y-1.5 left-1/2 border-l-2 border-dotted border-[var(--cv-ink)]" />
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--cv-cream)]"
          style={{ left: `${50 + at * 46}%`, backgroundColor: dot }}
        />
      </div>
      <div className="cv-num mt-1.5 flex justify-between text-[0.6875rem] text-[var(--cv-dim)]">
        <span>{b.miss}</span>
        <span>{b.line(formatLine(bet.line))}</span>
        <span>{b.cover}</span>
      </div>
    </div>
  );
}

/**
 * One bet as a ticket stub: the matchup (with the score once there is one),
 * the pick on the team's colour, what it is worth, and for a settled bet,
 * where the final landed against the line. A note (the league, on My bets)
 * sits above it.
 */
export function BetStub({ bet, game, startingChips, note }: { bet: StubBet; game: Game; startingChips: number; note?: string }) {
  const team = bet.side === "home" ? game.home : game.away;
  const scored = game.homeScore !== null && game.awayScore !== null && (game.state === "in" || game.state === "post");
  return (
    <li className="cv-panel cv-ticket p-4 [--cut:2.6rem]">
      {note && <p className="cv-label mb-2 truncate">{note}</p>}
      <div className="flex items-center gap-2">
        {(["away", "home"] as const).map((sd, i) => (
          <span key={sd} className="flex min-w-0 items-center gap-1.5">
            {i === 1 && <span className="cv-num px-0.5 text-xs text-[var(--cv-dim)]">{copy.home.at}</span>}
            <TeamLogo team={game[sd]} size={26} />
            <span className="cv-num truncate text-sm font-bold">
              {game[sd]?.abbr || game[sd]?.short || copy.game.tbd}
              {scored && <span className="ml-1">{sd === "home" ? game.homeScore : game.awayScore}</span>}
            </span>
          </span>
        ))}
        <span className="ml-auto">
          <StatusTag status={bet.status}>{copy.bets[bet.status]}</StatusTag>
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="cv-pill text-sm text-white" style={{ backgroundColor: teamHex(team) }}>
          {team?.abbr || team?.short} {formatLine(bet.line)}
        </span>
        <span className="flex items-end gap-2">
          {bet.status === "open" && <ChipStack amount={bet.stake} startingChips={startingChips} scale={0.55} />}
          <BetAmount bet={bet} size="lg" />
        </span>
      </div>
      {bet.status !== "open" && bet.status !== "void" && <ResultMeter bet={bet} game={game} />}
    </li>
  );
}

/**
 * A record at a glance: a ring of wins against losses with the record in the
 * middle, and four tiles for what it came to.
 */
export function BetSummary({ bets }: { bets: StubBet[] }) {
  const t = copy.league.summary;
  const wins = bets.filter((b) => b.status === "won");
  const losses = bets.filter((b) => b.status === "lost");
  const won = wins.reduce((n, b) => n + (b.paid ?? 0) - b.stake, 0);
  const lost = losses.reduce((n, b) => n + b.stake, 0);
  const inPlay = bets.filter((b) => b.status === "open").reduce((n, b) => n + b.stake, 0);
  const best = Math.max(0, ...wins.map((b) => (b.paid ?? 0) - b.stake));
  const decided = wins.length + losses.length;
  const pct = decided === 0 ? 0 : Math.round((wins.length / decided) * 100);

  const R = 40;
  const C = 2 * Math.PI * R;
  const winArc = decided === 0 ? 0 : (wins.length / decided) * C;

  const tiles = [
    { label: t.won, value: won > 0 ? signedChips(won) : "0", tone: won > 0 ? "cv-up" : "" },
    { label: t.lost, value: lost > 0 ? signedChips(-lost) : "0", tone: lost > 0 ? "cv-down" : "" },
    { label: t.inPlay, value: chips(inPlay), tone: "" },
    { label: t.best, value: best > 0 ? signedChips(best) : "0", tone: best > 0 ? "text-[var(--cv-gold)]" : "" },
  ];

  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-4">
      <div className="relative h-32 w-32">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={R} fill="none" stroke={decided === 0 ? "var(--cv-line)" : "var(--cv-loss)"} strokeWidth="14" />
          {winArc > 0 && (
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--cv-win)" strokeWidth="14" strokeDasharray={`${winArc} ${C}`} />
          )}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <span className="cv-wide text-[1.75rem] leading-none">{t.record(wins.length, losses.length)}</span>
          <span className="cv-num mt-1 text-[0.6875rem] text-[var(--cv-dim)] uppercase">{t.winRate(pct)}</span>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {tiles.map((x) => (
          <div key={x.label} className="cv-tile px-3 py-2.5">
            <dt className="cv-label">{x.label}</dt>
            <dd className={`cv-wide mt-0.5 truncate text-xl ${x.tone}`}>{x.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
