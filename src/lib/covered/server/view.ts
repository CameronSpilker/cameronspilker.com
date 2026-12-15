import { rankStandings } from "../rules.ts";
import { profitSeries } from "../series.ts";
import { form, streak } from "../visual.ts";
import { leagueBadges, NO_BADGE } from "../badges.ts";
import type { BetResult } from "../types.ts";
import { findSlate, onBoard } from "../slates.ts";
import { games as loadGames, members as loadMembers, ticketCounts, visibleBets, type League } from "./store.ts";

/**
 * Everything a league looks like to one player, worked out once: standings
 * with recent form, their stack over time, their bets, and the counts the
 * board shows before kickoff. The league page and the home screen both read
 * from this, so they never disagree.
 */
export async function leagueView(league: League, userId: string) {
  const [games, people, bets, counts] = await Promise.all([
    loadGames(league.slate, league.id),
    loadMembers(league.id),
    visibleBets(league.id, userId),
    ticketCounts(league.id),
  ]);
  const byId = new Map(people.map((p) => [p.userId, p]));
  const kickoffs = new Map(games.map((g) => [g.id, Date.parse(g.kickoff)]));
  const me = byId.get(userId)!;

  const boardBets = bets.map((b) => {
    const p = byId.get(b.userId);
    return {
      ...b,
      mine: b.userId === userId,
      who: { userId: b.userId, name: p?.displayName ?? "?", avatarAt: p?.avatarAt ?? null, color: p?.favTeamColor ?? null },
    };
  });

  // Each player's settled results in the order the games were played.
  const settledBets = bets
    .filter((b) => b.status !== "open")
    .sort((a, b) => (kickoffs.get(a.gameId) ?? 0) - (kickoffs.get(b.gameId) ?? 0) || a.placedAt.localeCompare(b.placedAt));
  const results = new Map<string, BetResult[]>();
  for (const b of settledBets) results.set(b.userId, [...(results.get(b.userId) ?? []), b.status as BetResult]);

  const standings = rankStandings(people);
  const badges = badgesFrom(standings, settledBets);
  const ranked = standings.map((p) => ({
    ...p,
    me: p.userId === userId,
    form: form(results.get(p.userId) ?? []),
    badge: badges.get(p.userId) ?? NO_BADGE,
  }));

  const lines = profitSeries(
    settledBets.map((b) => ({ userId: b.userId, gameId: b.gameId, stake: b.stake, paid: b.paid ?? 0 })),
    kickoffs,
    people.map((p) => p.userId),
  );
  const series = people.map((p) => ({
    userId: p.userId,
    name: p.displayName.split(" ")[0],
    me: p.userId === userId,
    points: lines.get(p.userId) ?? [],
  }));
  const mine = lines.get(userId) ?? [];
  const spark = mine.map((p, i) => ({ value: league.startingChips + p.profit, delta: p.profit - (i > 0 ? mine[i - 1].profit : 0) }));

  const slate = findSlate(league.slate);
  const now = Date.now();

  return {
    games,
    /** The games the board shows: all of a short slate, the days around now of a long one. */
    board: games.filter((g) => onBoard(slate, g.kickoff, g.state, now)),
    people,
    me,
    boardBets,
    myBets: boardBets.filter((b) => b.mine).reverse(),
    counts,
    settledBets,
    settledGames: new Set(settledBets.map((b) => b.gameId)).size,
    ranked,
    myRank: ranked.find((r) => r.me)?.rank ?? people.length,
    myStreak: streak(results.get(userId) ?? []),
    series,
    spark,
  };
}

export type LeagueView = Awaited<ReturnType<typeof leagueView>>;

/** Badges from ranked standings and settled bets already in play order. */
function badgesFrom(
  standings: { userId: string; rank: number; profit: number }[],
  settled: { userId: string; gameId: string; status: string }[],
) {
  return leagueBadges(
    standings,
    settled.map((b) => ({ userId: b.userId, gameId: b.gameId, status: b.status as BetResult })),
  );
}

/**
 * Every player's badge in a league, for a page that loaded its own members,
 * games and bets rather than the whole view. Counts the same way the league
 * page does.
 */
export function leagueBadgeMap(
  people: Parameters<typeof rankStandings>[0],
  games: { id: string; kickoff: string }[],
  bets: { userId: string; gameId: string; status: string; placedAt: string }[],
) {
  const kickoffs = new Map(games.map((g) => [g.id, Date.parse(g.kickoff)]));
  const settled = bets
    .filter((b) => b.status !== "open")
    .sort((a, b) => (kickoffs.get(a.gameId) ?? 0) - (kickoffs.get(b.gameId) ?? 0) || a.placedAt.localeCompare(b.placedAt));
  return badgesFrom(rankStandings(people), settled);
}
