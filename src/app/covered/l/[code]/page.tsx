import { notFound } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { canRebuy, rankStandings } from "@/lib/covered/rules";
import { profitSeries } from "@/lib/covered/series";
import { findSlate } from "@/lib/covered/slates";
import { form, streak } from "@/lib/covered/visual";
import type { BetResult } from "@/lib/covered/types";
import { isAdminEmail } from "@/lib/covered/server/db";
import { freshen, renderTime } from "@/lib/covered/server/sync";
import { games as loadGames, leagueForMember, members as loadMembers, ticketCounts, visibleBets } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { Board, type BoardBet } from "@/components/covered/Board";
import { BetStub, BetSummary } from "@/components/covered/BetStub";
import { Chip3D } from "@/components/covered/Chips";
import { InviteButton } from "@/components/covered/InviteButton";
import { ProfitChart, type ProfitSeries } from "@/components/covered/ProfitChart";
import { Podium, Standings } from "@/components/covered/Standings";
import { Sparkline } from "@/components/covered/Sparkline";
import { LeagueTabs } from "@/components/covered/LeagueTabs";
import { rebuyAction } from "../../actions";
import { requireProfile } from "../../session";

export const dynamic = "force-dynamic";

export default async function LeaguePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await requireProfile(`/covered/l/${code}`);
  const league = await leagueForMember(code, user.id);
  if (!league) notFound();
  await freshen(league.slate);

  const [games, people, bets, counts] = await Promise.all([
    loadGames(league.slate),
    loadMembers(league.id),
    visibleBets(league.id, user.id),
    ticketCounts(league.id),
  ]);
  const t = copy.league;
  const now = renderTime();
  const me = people.find((p) => p.userId === user.id)!;
  const byId = new Map(people.map((p) => [p.userId, p]));
  const gameById = new Map(games.map((g) => [g.id, g]));
  const kickoffs = new Map(games.map((g) => [g.id, Date.parse(g.kickoff)]));

  const boardBets: BoardBet[] = bets.map((b) => {
    const p = byId.get(b.userId);
    return {
      ...b,
      mine: b.userId === user.id,
      who: { userId: b.userId, name: p?.displayName ?? "?", avatarAt: p?.avatarAt ?? null, color: p?.favTeamColor ?? null },
    };
  });

  // Each player's settled results in the order the games were played.
  const settledBets = bets
    .filter((b) => b.status !== "open")
    .sort((a, b) => (kickoffs.get(a.gameId) ?? 0) - (kickoffs.get(b.gameId) ?? 0) || a.placedAt.localeCompare(b.placedAt));
  const results = new Map<string, BetResult[]>();
  for (const b of settledBets) results.set(b.userId, [...(results.get(b.userId) ?? []), b.status as BetResult]);

  const ranked = rankStandings(people).map((p) => ({ ...p, me: p.userId === user.id, form: form(results.get(p.userId) ?? []) }));
  const myRank = ranked.find((r) => r.me)?.rank ?? people.length;
  const myStreak = streak(results.get(user.id) ?? []);

  const lines = profitSeries(
    settledBets.map((b) => ({ userId: b.userId, gameId: b.gameId, stake: b.stake, paid: b.paid ?? 0 })),
    kickoffs,
    people.map((p) => p.userId),
  );
  const series: ProfitSeries[] = people.map((p) => ({
    userId: p.userId,
    name: p.displayName.split(" ")[0],
    me: p.userId === user.id,
    points: lines.get(p.userId) ?? [],
  }));
  const mine = lines.get(user.id) ?? [];
  const spark = mine.map((p, i) => ({ value: league.startingChips + p.profit, delta: p.profit - (i > 0 ? mine[i - 1].profit : 0) }));

  const times = games.map((g) => Date.parse(g.kickoff));
  const start = Math.min(...times) - 12 * 3600_000;
  const lastSettled = Math.max(start + 86_400_000, ...series.flatMap((s) => s.points.map((p) => p.t)));
  const end = Math.max(lastSettled, Math.min(now, Math.max(...times))) + 12 * 3600_000;
  const settledGames = new Set(settledBets.map((b) => b.gameId)).size;

  const myBets = boardBets.filter((b) => b.mine).reverse();
  const openBets = myBets.filter((b) => b.status === "open").length;
  const slate = findSlate(league.slate);

  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-5xl px-4 pt-2 pb-28 sm:px-6 sm:pt-6 lg:pb-12">
        <section>
          <div className="flex items-center justify-between gap-3">
            <p className="cv-label min-w-0 truncate">
              {league.name} · {slate?.short}
            </p>
            <InviteButton path={`/covered/join/${league.inviteCode}`} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Chip3D color="gold" size={50} />
              <p className="cv-wide truncate text-[3.25rem] leading-none sm:text-6xl">
                <span className="sr-only">{t.balance}: </span>
                {chips(me.balance)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span
                className={`cv-pill ${me.profit > 0 ? "bg-[var(--cv-win-solid)] text-white" : me.profit < 0 ? "bg-[var(--cv-loss-solid)] text-white" : ""}`}
              >
                {me.profit > 0 ? "▲" : me.profit < 0 ? "▼" : "="} {me.profit === 0 ? t.even : chips(Math.abs(me.profit))}
                <span className="sr-only"> {me.profit > 0 ? t.up : me.profit < 0 ? t.down : ""}</span>
              </span>
              <span className="cv-pill bg-[var(--cv-gold)] text-[var(--cv-ink)]">{t.rank(myRank, people.length)}</span>
            </div>
          </div>

          <div className="mt-3" title={spark.length > 0 ? t.spark : t.sparkEmpty}>
            <Sparkline start={league.startingChips} points={spark} />
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="cv-pill">◉ {t.inPlayPill(chips(me.inPlay))}</span>
            <span className="cv-pill">{t.recordPill(me.wins, me.losses)}</span>
            {myStreak && myStreak.n >= 2 && (
              <span className={`cv-pill ${myStreak.kind === "won" ? "cv-up" : "cv-down"}`}>{t.streak(myStreak.kind === "won", myStreak.n)}</span>
            )}
            {spark.length === 0 && <span className="cv-pill font-medium text-[var(--cv-dim)]">{t.sparkEmpty}</span>}
          </div>
        </section>

        {canRebuy(me) && (
          <form action={rebuyAction} className="cv-panel cv-ticket mt-4 space-y-3 p-4 px-5">
            <p className="text-sm text-[var(--cv-dim)]">{t.rebuyHint}</p>
            <input type="hidden" name="league" value={league.code} />
            <button className="cv-btn w-full sm:w-auto">{t.rebuy(chips(league.startingChips))}</button>
          </form>
        )}

        <div className="mt-6">
          <LeagueTabs
            openBets={openBets}
            games={
              <Board
                league={league.code}
                games={games}
                bets={boardBets}
                tickets={Object.fromEntries(counts)}
                balance={me.balance}
                startingChips={league.startingChips}
                now={now}
              />
            }
            standings={
              <div className="space-y-5">
                <h2 className="cv-label">
                  {t.standings} · {t.afterGames(settledGames)}
                </h2>
                <Podium league={league.code} rows={ranked} />
                <section className="cv-panel -mt-5 p-4 pt-3 lg:mt-0">
                  <Standings league={league.code} rows={ranked} />
                </section>
                <section className="cv-panel p-4">
                  <h2 className="cv-label">{t.chart}</h2>
                  {settledBets.length > 0 ? (
                    <div className="mt-3">
                      <ProfitChart series={series} start={start} end={end} />
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--cv-dim)]">{t.chartEmpty}</p>
                  )}
                </section>
              </div>
            }
            bets={
              <section className="space-y-4">
                <h2 className="cv-label">{t.yourBets}</h2>
                <BetSummary bets={myBets} />
                {myBets.length === 0 ? (
                  <p className="cv-tile p-4 text-sm text-[var(--cv-dim)]">{t.noBets}</p>
                ) : (
                  <ul className="space-y-3">
                    {myBets.map((b) => {
                      const g = gameById.get(b.gameId);
                      return g ? <BetStub key={b.id} bet={b} game={g} startingChips={league.startingChips} /> : null;
                    })}
                  </ul>
                )}
              </section>
            }
          />
        </div>
      </main>
    </>
  );
}
