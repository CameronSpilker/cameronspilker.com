import Link from "next/link";
import { notFound } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { canRebuy } from "@/lib/covered/rules";
import type { Side } from "@/lib/covered/types";
import { findSlate } from "@/lib/covered/slates";
import { isAdminEmail } from "@/lib/covered/server/db";
import { freshen, renderTime } from "@/lib/covered/server/sync";
import { leagueForMember, markSeen, myLeagues } from "@/lib/covered/server/store";
import { leagueCatchUp, leagueView } from "@/lib/covered/server/view";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { Board } from "@/components/covered/Board";
import { BetStub, BetSummary } from "@/components/covered/BetStub";
import { LeagueBar } from "@/components/covered/LeagueBar";
import { LeagueHero } from "@/components/covered/LeagueHero";
import { LiveRefresh } from "@/components/covered/LiveRefresh";
import { ProfitChart } from "@/components/covered/ProfitChart";
import { Podium, Standings } from "@/components/covered/Standings";
import { BadgeKey } from "@/components/covered/Badges";
import { LeagueTabs, type Tab } from "@/components/covered/LeagueTabs";
import { Tour } from "@/components/covered/Tour";
import { CatchUp } from "@/components/covered/CatchUp";
import { rebuyAction } from "../../actions";
import { requireProfile } from "../../session";
import { ArrowRight } from "@/components/covered/Icons";

export const dynamic = "force-dynamic";

/**
 * A league. `?tab=standings` or `?tab=bets` opens on that tab, and
 * `?bet=<game>` opens the bet slip (`&side=<home|away>` picks a team in it), which is how the home
 * screen's picks land here in one tap. `?tour=1` plays the first sign in tour again.
 */
export default async function LeaguePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ tab?: string; bet?: string; side?: string; tour?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const user = await requireProfile(`/covered/l/${code}`);
  const league = await leagueForMember(code, user.id);
  if (!league) notFound();
  await freshen(league.slate);

  // The tour runs once, on the first league page someone opens, and again from
  // their profile. It comes first: while it plays the visit is not marked, so
  // the catch up waits for the next one.
  const replay = query.tour === "1";
  const tour = replay || !user.touredAt;
  const [v, leagues, since] = await Promise.all([leagueView(league, user.id), myLeagues(user.id), tour ? null : markSeen(league.id, user.id)]);
  const t = copy.league;
  const now = renderTime();
  const gameById = new Map(v.games.map((g) => [g.id, g]));

  // A slate with no games yet (a playoff not set) still draws a chart around today.
  const times = v.games.length ? v.games.map((g) => Date.parse(g.kickoff)) : [now];
  const start = Math.min(...times) - 12 * 3600_000;
  const lastSettled = Math.max(start + 86_400_000, ...v.series.flatMap((s) => s.points.map((p) => p.t)));
  const end = Math.max(lastSettled, Math.min(now, Math.max(...times))) + 12 * 3600_000;

  const openBets = v.myBets.filter((b) => b.status === "open").length;
  const live = v.games.some((g) => g.state === "in");
  const tab: Tab = query.tab === "standings" || query.tab === "bets" ? query.tab : "games";
  const side: Side | null = query.side === "home" || query.side === "away" ? query.side : null;
  const initialPick = query.bet ? { gameId: query.bet, side } : undefined;

  return (
    <>
      <CoveredChrome user={user} bar={false} />
      <LiveRefresh seconds={live ? 30 : 90} />
      {tour ? <Tour startingChips={league.startingChips} replay={replay} /> : <CatchUp data={leagueCatchUp(v, user.id, since)} />}
      <main className="mx-auto w-full max-w-5xl px-4 pt-3 sm:px-6 sm:pt-6">
        <section>
          <LeagueBar league={league} leagues={leagues} inviteCode={league.inviteCode} settingsHref={`/covered/l/${league.code}/settings`} />
          <LeagueHero
            balance={v.me.balance}
            profit={v.me.profit}
            rank={v.myRank}
            players={v.people.length}
            inPlay={v.me.inPlay}
            wins={v.me.wins}
            losses={v.me.losses}
            streak={v.myStreak}
            startingChips={league.startingChips}
            spark={v.spark}
          />
        </section>

        {canRebuy(v.me, league.rebuysOn) && (
          <form action={rebuyAction} className="cv-panel cv-ticket mt-4 space-y-3 p-4 px-5">
            <p className="text-sm text-[var(--cv-dim)]">{t.rebuyHint}</p>
            <input type="hidden" name="league" value={league.code} />
            <button className="cv-btn w-full sm:w-auto">{t.rebuy(chips(league.startingChips))}</button>
          </form>
        )}

        <div className="mt-6">
          <LeagueTabs
            league={league.code}
            admin={isAdminEmail(user.email)}
            initial={tab}
            openBets={openBets}
            games={
              <Board
                league={league.code}
                games={v.board}
                bets={v.boardBets}
                tickets={Object.fromEntries(v.counts)}
                balance={v.me.balance}
                startingChips={league.startingChips}
                now={now}
                initialPick={initialPick}
                span={findSlate(league.slate)?.window}
              />
            }
            standings={
              <div className="space-y-5">
                <h2 className="cv-label">
                  {t.standings} · {t.afterGames(v.settledGames)}
                </h2>
                <Podium league={league.code} rows={v.ranked} />
                <section className="cv-panel -mt-5 p-4 pt-3 lg:mt-0">
                  <Standings league={league.code} rows={v.ranked} />
                </section>
                <section data-tour="badge-key" className="cv-panel p-4">
                  <BadgeKey />
                </section>
                <section className="cv-panel p-4">
                  <h2 className="cv-label">{t.chart}</h2>
                  {v.settledBets.length > 0 ? (
                    <div className="mt-3">
                      <ProfitChart series={v.series} start={start} end={end} />
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--cv-dim)]">{t.chartEmpty}</p>
                  )}
                </section>
              </div>
            }
            bets={
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="cv-label">{t.yourBets}</h2>
                  <Link href={`/covered/bets?league=${league.code}`} className="cv-label hover:text-[var(--cv-text)]">
                    {copy.myBets.allTime} <ArrowRight size={11} />
                  </Link>
                </div>
                <BetSummary bets={v.myBets} />
                {v.myBets.length === 0 ? (
                  <p className="cv-tile p-4 text-sm text-[var(--cv-dim)]">{t.noBets}</p>
                ) : (
                  <ul className="space-y-3">
                    {v.myBets.map((b) => {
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
