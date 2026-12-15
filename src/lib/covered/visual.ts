/**
 * The numbers behind Covered's pictures: how a pile of chips is stacked, where
 * a final score lands against a line, a player's recent form and streak.
 * Pure, so the drawings stay dumb and these stay tested.
 */
import type { BetStatus, Side } from "./types.ts";

/** Chip colours in a stack: whole chips, and the one on top for what is left over. */
export type Denom = "big" | "mid" | "small";

/** One whole chip is a tenth of the starting stack, so a full stack is always ten tall. */
export function chipUnit(startingChips: number): number {
  return Math.max(1, Math.round(startingChips / 10));
}

export type Stack = { columns: Denom[][]; overflow: number };

/**
 * An amount as a pile of chips, ten to a column. Each whole unit is one big
 * chip, and whatever is left over sits on top as one smaller chip, coloured by
 * how much it is. So the count only ever grows with the amount: a small bet is
 * a short stack and a big one is a tall pile, and size reads before the number
 * does. Past `maxColumns` the rest is counted in `overflow` rather than drawn.
 */
export function chipStack(amount: number, startingChips: number, maxColumns = 4, perColumn = 10): Stack {
  const unit = chipUnit(startingChips);
  const a = Math.max(0, Math.floor(amount));
  const chips: Denom[] = Array.from({ length: Math.floor(a / unit) }, () => "big" as const);
  const rest = a % unit;
  if (rest > 0) chips.push(rest * 4 >= unit ? "mid" : "small");
  const columns: Denom[][] = [];
  for (let i = 0; i < chips.length && columns.length < maxColumns; i += perColumn) columns.push(chips.slice(i, i + perColumn));
  const drawn = columns.reduce((n, c) => n + c.length, 0);
  return { columns, overflow: chips.length - drawn };
}

/**
 * The chips you tap to build a bet in the slip: 2.5, 5, 10 and 25 percent of
 * the starting stack (25, 50, 100, 250 in a 1,000 chip league).
 */
export function slipChips(startingChips: number): number[] {
  return [0.025, 0.05, 0.1, 0.25].map((f) => Math.max(1, Math.round(startingChips * f)));
}

/**
 * Where a final score landed against a bet, from -1 (missed by a mile) to 1
 * (covered by a mile), with 0 on the line itself. `points` is the raw margin
 * against the line, for the label.
 */
export function coverMargin(side: Side, line: number, homeScore: number, awayScore: number, span = 21): { at: number; points: number } {
  const margin = side === "home" ? homeScore - awayScore : awayScore - homeScore;
  const points = margin + line;
  return { at: Math.max(-1, Math.min(1, points / span)), points };
}

/**
 * The bet slip's strip of final margins, from the away team winning by `span`
 * on the left to the home team winning by `span` on the right. Returns where
 * the line sits on it (0 to 1) and which side of it wins for this bet.
 */
export function marginStrip(homeLine: number, side: Side, span = 21): { cut: number; winRight: boolean } {
  // A home bet at -1.5 covers when home wins by more than 1.5: right of +1.5.
  const cut = Math.max(0, Math.min(1, (-homeLine + span) / (2 * span)));
  return { cut, winRight: side === "home" };
}

type Settled = Exclude<BetStatus, "open">;

/** The last `n` results, oldest first, for the little squares beside a name. */
export function form(results: Settled[], n = 5): Settled[] {
  return results.slice(-n);
}

/** The current run of wins or losses. Pushes and refunds neither break nor extend it. */
export function streak(results: Settled[]): { kind: "won" | "lost"; n: number } | null {
  let kind: "won" | "lost" | null = null;
  let n = 0;
  for (let i = results.length - 1; i >= 0; i--) {
    const r = results[i];
    if (r !== "won" && r !== "lost") continue;
    if (kind === null) kind = r;
    if (r !== kind) break;
    n++;
  }
  return kind ? { kind, n } : null;
}

/** Bets on each side of a game, for the league picks bar. */
export function pickSplit(bets: { side: Side; stake: number }[]): { away: number; home: number; awayChips: number; homeChips: number } {
  const out = { away: 0, home: 0, awayChips: 0, homeChips: 0 };
  for (const b of bets) {
    out[b.side]++;
    out[b.side === "home" ? "homeChips" : "awayChips"] += b.stake;
  }
  return out;
}
