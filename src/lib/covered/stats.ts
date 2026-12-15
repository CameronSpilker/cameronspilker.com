/**
 * Lifetime numbers for one player, across every league they are in: filter
 * their bets by league, sport, favourite or underdog, and result, then count
 * what is left. Pure, so the My bets page stays a drawing of these.
 */
import type { BetStatus, Side } from "./types.ts";
import { streak } from "./visual.ts";

export type StatBet = {
  id: string;
  leagueCode: string;
  sport: string;
  side: Side;
  /** From the bet's own side: below zero is the favourite. */
  line: number;
  stake: number;
  status: BetStatus;
  paid: number | null;
  /** The game's kickoff, ISO. Results are counted in the order games were played. */
  kickoff: string;
};

export type Pick = "fav" | "dog";
export type BetFilter = { league?: string; sport?: string; pick?: Pick; result?: BetStatus };

/** A pick'em (line 0) is neither, so it only shows when no pick filter is on. */
export function pickOf(line: number): Pick | null {
  return line < 0 ? "fav" : line > 0 ? "dog" : null;
}

export function filterBets<T extends StatBet>(bets: T[], f: BetFilter): T[] {
  return bets.filter(
    (b) =>
      (!f.league || b.leagueCode === f.league) &&
      (!f.sport || b.sport === f.sport) &&
      (!f.pick || pickOf(b.line) === f.pick) &&
      (!f.result || b.status === f.result),
  );
}

export type Stats = {
  bets: number;
  wins: number;
  losses: number;
  pushes: number;
  open: number;
  /** Chips put on bets that have settled (refunds left out). */
  staked: number;
  /** What settled bets made, after their stakes. */
  net: number;
  /** Net as a share of staked, in whole percent. Null before anything settles. */
  roi: number | null;
  /** Wins out of wins and losses, in whole percent. Null before either. */
  winRate: number | null;
  avgStake: number;
  inPlay: number;
  best: number;
  worst: number;
  streak: { kind: "won" | "lost"; n: number } | null;
};

const byKickoff = (a: StatBet, b: StatBet) => a.kickoff.localeCompare(b.kickoff) || a.id.localeCompare(b.id);
const counted = (b: StatBet) => b.status === "won" || b.status === "lost" || b.status === "push";
const netOf = (b: StatBet) => (b.paid ?? 0) - b.stake;

export function betStats(bets: StatBet[]): Stats {
  const settled = bets.filter(counted);
  const wins = settled.filter((b) => b.status === "won").length;
  const losses = settled.filter((b) => b.status === "lost").length;
  const staked = settled.reduce((n, b) => n + b.stake, 0);
  const net = settled.reduce((n, b) => n + netOf(b), 0);
  const placed = bets.filter((b) => b.status !== "void");
  const nets = settled.map(netOf);
  return {
    bets: placed.length,
    wins,
    losses,
    pushes: settled.length - wins - losses,
    open: bets.filter((b) => b.status === "open").length,
    staked,
    net,
    roi: staked === 0 ? null : Math.round((net / staked) * 100),
    winRate: wins + losses === 0 ? null : Math.round((wins / (wins + losses)) * 100),
    avgStake: placed.length === 0 ? 0 : Math.round(placed.reduce((n, b) => n + b.stake, 0) / placed.length),
    inPlay: bets.filter((b) => b.status === "open").reduce((n, b) => n + b.stake, 0),
    best: Math.max(0, ...nets),
    worst: Math.min(0, ...nets),
    streak: streak([...settled].sort(byKickoff).map((b) => b.status as "won" | "lost" | "push")),
  };
}

/** Newest first, in exactly the reverse of the order running totals are counted in. */
export function newestFirst<T extends StatBet>(bets: T[]): T[] {
  return [...bets].sort((a, b) => byKickoff(b, a));
}

/** Running net after each settled bet, in the order the games were played. */
export function netSeries(bets: StatBet[]): { value: number; delta: number }[] {
  let total = 0;
  return bets
    .filter(counted)
    .sort(byKickoff)
    .map((b) => {
      const delta = netOf(b);
      total += delta;
      return { value: total, delta };
    });
}

/** Stats for each value of a key (each league, each sport), biggest net first. */
export function breakdown<T extends StatBet>(bets: T[], key: (b: T) => string): { key: string; stats: Stats }[] {
  const groups = new Map<string, T[]>();
  for (const b of bets) groups.set(key(b), [...(groups.get(key(b)) ?? []), b]);
  return [...groups].map(([k, g]) => ({ key: k, stats: betStats(g) })).sort((a, b) => b.stats.net - a.stats.net || a.key.localeCompare(b.key));
}

/**
 * Your running net after each settled bet, by bet id, counted in the order
 * the games were played. Open and refunded bets have no entry: they have not
 * moved the total.
 */
export function runningNet(bets: StatBet[]): Map<string, number> {
  const out = new Map<string, number>();
  let total = 0;
  for (const b of bets.filter(counted).sort(byKickoff)) {
    total += netOf(b);
    out.set(b.id, total);
  }
  return out;
}
