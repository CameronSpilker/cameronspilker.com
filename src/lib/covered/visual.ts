/**
 * The numbers behind Covered's pictures: how a pile of chips is stacked, where
 * a final score lands against a line, a player's recent form and streak.
 * Pure, so the drawings stay dumb and these stay tested.
 */
import type { BetStatus, Side } from "./types.ts";

/**
 * Chips come in real values, the same ones you tap in the bet slip. In a
 * 1,000 chip league they are 250, 100, 50 and 25, with 5s and 1s for change;
 * bigger leagues scale them up (a 5,000 chip league has 1,250 chips). Each
 * value has its own colour, so a stack can be read like a real one.
 */
export type Denom = "c250" | "c100" | "c50" | "c25" | "c5" | "c1";

const STEPS: { denom: Denom; per1000: number }[] = [
  { denom: "c250", per1000: 250 },
  { denom: "c100", per1000: 100 },
  { denom: "c50", per1000: 50 },
  { denom: "c25", per1000: 25 },
  { denom: "c5", per1000: 5 },
  { denom: "c1", per1000: 1 },
];

/** Every chip value in a league, largest first. The 1 is always there, so any whole amount can be made. */
export function chipValues(startingChips: number): { denom: Denom; value: number }[] {
  const k = Math.max(1, startingChips / 1000);
  const out = STEPS.map((s) => ({ denom: s.denom, value: s.denom === "c1" ? 1 : Math.round(s.per1000 * k) }));
  return out.filter((c, i) => out.findIndex((d) => d.value === c.value) === i);
}

/** The chips you tap to build a bet: the four biggest values (25, 50, 100, 250 in a 1,000 chip league). */
export function slipChips(startingChips: number): { denom: Denom; value: number }[] {
  return chipValues(startingChips).slice(0, 4).reverse();
}

/** One column of a stack: chips of a single value. */
export type StackColumn = { denom: Denom; value: number; count: number };

/**
 * An amount as real chips, the fewest it takes: 400 is a 250, a 100 and a 50.
 * Columns run largest value first, one value per column.
 */
export function chipStack(amount: number, startingChips: number): StackColumn[] {
  let left = Math.max(0, Math.floor(amount));
  const out: StackColumn[] = [];
  for (const c of chipValues(startingChips)) {
    const count = Math.floor(left / c.value);
    if (count > 0) out.push({ ...c, count });
    left -= count * c.value;
  }
  return out;
}

/**
 * The chips someone actually tapped, grouped into columns. Two 25s stay two
 * 25s rather than becoming a 50, so the stack is exactly what was put down.
 */
export function tappedStack(taps: number[], startingChips: number): StackColumn[] {
  const values = chipValues(startingChips);
  const out: StackColumn[] = [];
  for (const c of values) {
    const count = taps.filter((t) => t === c.value).length;
    if (count > 0) out.push({ ...c, count });
  }
  return out;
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
