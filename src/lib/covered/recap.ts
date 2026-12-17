/**
 * Two ways of saying what the league did, both worked out from bets and games
 * each time a page loads, so nothing here is stored.
 *
 * `reveal` is a game's picks once it kicks off: who is on each side and with
 * how many chips. `catchUp` is what settled while someone was away: their own
 * results, how far they moved in the standings, and a line or two about
 * everyone else.
 */
import { rankStandings } from "./rules.ts";
import { coverMargin } from "./visual.ts";
import type { BetStatus, Side } from "./types.ts";

type RevealBet = { id: string; userId: string; side: Side; line: number; stake: number; status: BetStatus; paid: number | null };

export type RevealSide<B extends RevealBet> = {
  side: Side;
  /** Bets on this side, biggest stake first. */
  bets: B[];
  /** Different people on this side (one person can place two bets). */
  people: number;
  chips: number;
};

export type Reveal<B extends RevealBet> = {
  away: RevealSide<B>;
  home: RevealSide<B>;
  people: number;
  chips: number;
  /** The one person on a side that at least two others went against. */
  alone: { userId: string; side: Side } | null;
};

/** A game's picks, split by side. Void bets are left out: they were never in play. */
export function reveal<B extends RevealBet>(bets: B[]): Reveal<B> {
  const live = bets.filter((b) => b.status !== "void");
  const side = (sd: Side): RevealSide<B> => {
    const mine = live.filter((b) => b.side === sd).sort((a, b) => b.stake - a.stake || a.id.localeCompare(b.id));
    return { side: sd, bets: mine, people: new Set(mine.map((b) => b.userId)).size, chips: mine.reduce((n, b) => n + b.stake, 0) };
  };
  const away = side("away");
  const home = side("home");
  let alone: Reveal<B>["alone"] = null;
  for (const [one, other] of [
    [away, home],
    [home, away],
  ] as const) {
    if (one.people === 1 && other.people >= 2) alone = { userId: one.bets[0].userId, side: one.side };
  }
  return { away, home, people: new Set(live.map((b) => b.userId)).size, chips: away.chips + home.chips, alone };
}

type CatchUpBet = RevealBet & { gameId: string; settledAt: string | null };
type CatchUpPerson = { userId: string; profit: number; balance: number; inPlay: number };
type CatchUpGame = { id: string; homeScore: number | null; awayScore: number | null };

export type CatchUpResult<B extends CatchUpBet> = {
  bet: B;
  net: number;
  /** Points past the line: above 0 covered by that much, below 0 missed by that much. */
  points: number | null;
};

export type CatchUp<B extends CatchUpBet> = {
  since: string;
  /** Your bets that settled since then, in the order they settled. */
  mine: CatchUpResult<B>[];
  net: number;
  rank: { was: number; now: number; of: number };
  /** Games with a bet in this league that settled since then. */
  games: number;
  /** Whoever made the most since then, if anyone made anything. */
  best: { userId: string; net: number } | null;
  /** The closest miss since then, if one was within a point of the line. */
  beat: { userId: string; gameId: string; points: number } | null;
};

/** A miss this close or closer counts as a bad beat. */
export const BAD_BEAT = 1;

/**
 * What changed in a league between `since` and now, for `me`. Null when there
 * is no `since` (a first visit, which the tour covers) or nothing in the
 * league settled after it.
 */
export function catchUp<B extends CatchUpBet>(input: {
  me: string;
  since: string | null;
  people: CatchUpPerson[];
  bets: B[];
  games: CatchUpGame[];
}): CatchUp<B> | null {
  const { me, since, people, bets, games } = input;
  if (!since) return null;
  const from = Date.parse(since);
  const fresh = bets
    .filter((b) => b.status !== "open" && b.status !== "void" && b.settledAt && Date.parse(b.settledAt) > from)
    .sort((a, b) => Date.parse(a.settledAt!) - Date.parse(b.settledAt!) || a.id.localeCompare(b.id));
  if (fresh.length === 0) return null;

  const byGame = new Map(games.map((g) => [g.id, g]));
  const points = (b: B) => {
    const g = byGame.get(b.gameId);
    return g && g.homeScore !== null && g.awayScore !== null ? coverMargin(b.side, b.line, g.homeScore, g.awayScore).points : null;
  };

  const netBy = new Map<string, number>();
  for (const b of fresh) netBy.set(b.userId, (netBy.get(b.userId) ?? 0) + (b.paid ?? 0) - b.stake);

  // Standings rank by profit on settled bets, so taking away what settled
  // since gives the profit, and the place, at the last visit.
  const rankOf = (rows: CatchUpPerson[]) => rankStandings(rows).find((r) => r.userId === me)?.rank ?? rows.length;
  const was = rankOf(people.map((p) => ({ ...p, profit: p.profit - (netBy.get(p.userId) ?? 0) })));
  const now = rankOf(people);

  const mine = fresh.filter((b) => b.userId === me).map((bet) => ({ bet, net: (bet.paid ?? 0) - bet.stake, points: points(bet) }));

  let best: CatchUp<B>["best"] = null;
  for (const [userId, net] of netBy) if (net > 0 && (!best || net > best.net)) best = { userId, net };

  let beat: CatchUp<B>["beat"] = null;
  for (const b of fresh) {
    const p = b.status === "lost" ? points(b) : null;
    if (p !== null && p < 0 && -p <= BAD_BEAT && (!beat || p > beat.points)) beat = { userId: b.userId, gameId: b.gameId, points: p };
  }

  return {
    since,
    mine,
    net: mine.reduce((n, r) => n + r.net, 0),
    rank: { was, now, of: people.length },
    games: new Set(fresh.map((b) => b.gameId)).size,
    best,
    beat,
  };
}
