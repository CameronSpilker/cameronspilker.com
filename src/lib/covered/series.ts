/**
 * Builds the up or down chart's lines from settled bets: one step per game,
 * at its kickoff, so bets on the same game land together.
 */
export type SettledBet = { userId: string; gameId: string; stake: number; paid: number };

export function profitSeries(
  bets: SettledBet[],
  kickoffs: Map<string, number>,
  userIds: string[],
): Map<string, { t: number; profit: number }[]> {
  const out = new Map<string, { t: number; profit: number }[]>();
  for (const id of userIds) {
    const byGame = new Map<string, number>();
    for (const b of bets) if (b.userId === id) byGame.set(b.gameId, (byGame.get(b.gameId) ?? 0) + b.paid - b.stake);
    const steps = [...byGame.entries()]
      .map(([g, delta]) => ({ t: kickoffs.get(g) ?? 0, delta }))
      .sort((a, b) => a.t - b.t);
    let total = 0;
    out.set(
      id,
      steps.map((s) => ({ t: s.t, profit: (total += s.delta) })),
    );
  }
  return out;
}
