import type { Side } from "./types.ts";

/**
 * Each side's chance to win, estimated from the point spread alone. Final
 * margins land roughly on a bell curve centred on the spread, so the chance
 * the favourite wins is the share of that curve past zero. How wide the curve
 * is depends on the sport: these are the usual rules of thumb, in points.
 * They are estimates for reading a line at a glance, not a book's odds, and
 * the page says so.
 */
export const MARGIN_SPREAD: Readonly<Record<string, number>> = {
  nfl: 13.5,
  cfb: 15,
  cbb: 11,
};
const DEFAULT_SPREAD = 13.5;

/** The standard normal curve's share below x, to about 7 decimal places. */
export function normalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804 * Math.exp((-x * x) / 2);
  const tail = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

export type Chance = {
  /** Whole percents that add up to 100, each kept between 1 and 99. */
  home: number;
  away: number;
  /** The side the line favours, or null on a pick'em. */
  favourite: Side | null;
};

/** Chances from a line stored from the home side (-7.5: home favoured by 7.5). */
export function winChance(homeLine: number, sport: string): Chance {
  const sd = MARGIN_SPREAD[sport] ?? DEFAULT_SPREAD;
  const home = Math.min(99, Math.max(1, Math.round(normalCdf(-homeLine / sd) * 100)));
  return { home, away: 100 - home, favourite: homeLine < 0 ? "home" : homeLine > 0 ? "away" : null };
}
