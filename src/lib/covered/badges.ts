import type { BetResult } from "./types.ts";
import { streak } from "./visual.ts";

/**
 * Badges: a flame chip for a run of covers, and a crown chip for whoever is
 * alone in first. Nothing is stored. Both are worked out from bets that have
 * already settled, so they move the moment a result lands.
 */

/** The three flame chips, dim to bright. */
export type StreakTier = "warm" | "hot" | "fire";

/** Where each flame chip starts, best first. */
export const STREAK_TIERS: readonly { tier: StreakTier; min: number }[] = [
  { tier: "fire", min: 10 },
  { tier: "hot", min: 5 },
  { tier: "warm", min: 3 },
];

export function streakTier(n: number): StreakTier | null {
  return STREAK_TIERS.find((t) => n >= t.min)?.tier ?? null;
}

/**
 * One result per game, in the order the games were played, so ten bets on
 * one game count once. A game is lost if any bet on it lost (both sides of a
 * game is one win and one loss: a loss), won if one won and none lost, and a
 * push otherwise. Pass bets already in play order.
 */
export function gameResults(bets: { gameId: string; status: BetResult }[]): BetResult[] {
  const order: string[] = [];
  const byGame = new Map<string, BetResult>();
  for (const b of bets) {
    const was = byGame.get(b.gameId);
    if (was === undefined) order.push(b.gameId);
    const now: BetResult =
      was === "lost" || b.status === "lost" ? "lost" : was === "won" || b.status === "won" ? "won" : b.status === "void" && was ? was : b.status;
    byGame.set(b.gameId, now);
  }
  return order.map((g) => byGame.get(g)!);
}

/** Covers in a row, by game, counting back from the latest. Pushes and refunds neither break nor extend it. */
export function coverStreak(results: BetResult[]): number {
  const s = streak(results);
  return s && s.kind === "won" ? s.n : 0;
}

/**
 * The chip leader: the one player alone in first, and only once they are up.
 * A tie at the top means nobody holds it until the tie breaks.
 */
export function chipLeader(rows: { userId: string; rank: number; profit: number }[]): string | null {
  const first = rows.filter((r) => r.rank === 1);
  return first.length === 1 && first[0].profit > 0 ? first[0].userId : null;
}

export type Badge = { streak: number; tier: StreakTier | null; leader: boolean };

export const NO_BADGE: Badge = { streak: 0, tier: null, leader: false };

/**
 * Every player's badge in one league. `settled` is everyone's settled bets in
 * play order; `rows` is the ranked standings.
 */
export function leagueBadges(
  rows: { userId: string; rank: number; profit: number }[],
  settled: { userId: string; gameId: string; status: BetResult }[],
): Map<string, Badge> {
  const leader = chipLeader(rows);
  const out = new Map<string, Badge>();
  for (const r of rows) {
    const n = coverStreak(gameResults(settled.filter((b) => b.userId === r.userId)));
    out.set(r.userId, { streak: n, tier: streakTier(n), leader: r.userId === leader });
  }
  return out;
}
