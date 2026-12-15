import { notFound } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import { canRebuy, rankStandings } from "@/lib/covered/rules";
import { profitSeries } from "@/lib/covered/series";
import { findSlate } from "@/lib/covered/slates";
import { isAdminEmail } from "@/lib/covered/server/db";
import { freshen, renderTime } from "@/lib/covered/server/sync";
import { games as loadGames, leagueForMember, members as loadMembers, visibleBets } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { Board, BetLine, type BoardBet } from "@/components/covered/Board";
import { Chip } from "@/components/covered/ChipMark";
import { InviteButton } from "@/components/covered/InviteButton";
import { ProfitChart, type ProfitSeries } from "@/components/covered/ProfitChart";
import { Standings } from "@/components/covered/Standings";
import { LeagueTabs } from "@/components/covered/LeagueTabs";
import { LocalTime } from "@/components/covered/LocalTime";
import { rebuyAction } from "../../actions";
import { requireProfile } from "../../session";

export const dynamic = "force-dynamic";

export default async function LeaguePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await requireProfile(`/covered/l/${code}`);
  const league = await leagueForMember(code, user.id);
  if (!league) notFound();
  await freshen(league.slate);

  const [games, people, bets] = await Promise.all([loadGames(league.slate), loadMembers(league.id), visibleBets(league.id, user.id)]);
  const t = copy.league;
  const now = renderTime();
  const me = people.find((p) => p.userId === user.id)!;
  const byId = new Map(people.map((p) => [p.userId, p]));
  const gameById = new Map(games.map((g) => [g.id, g]));

  const boardBets: BoardBet[] = bets.map((b) => {
    const p = byId.get(b.userId);
    return {
      ...b,
      mine: b.userId === user.id,
      who: { userId: b.userId, name: p?.displayName ?? "?", avatarAt: p?.avatarAt ?? null, color: null },
    };
  });

  const standings = rankStandings(people).map((p) => ({ ...p, me: p.userId === user.id }));

  const kickoffs = new Map(games.map((g) => [g.id, Date.parse(g.kickoff)]));
  const settled = bets
    .filter((b) => b.status !== "open")
    .map((b) => ({ userId: b.userId, gameId: b.gameId, stake: b.stake, paid: b.paid ?? 0 }));
  const lines = profitSeries(
    settled,
    kickoffs,
    people.map((p) => p.userId),
  );
  const series: ProfitSeries[] = people.map((p) => ({
    userId: p.userId,
    name: p.displayName.split(" ")[0],
    me: p.userId === user.id,
    points: lines.get(p.userId) ?? [],
  }));
  const times = games.map((g) => Date.parse(g.kickoff));
  const start = Math.min(...times) - 12 * 3600_000;
  const lastSettled = Math.max(start + 86_400_000, ...series.flatMap((s) => s.points.map((p) => p.t)));
  const end = Math.max(lastSettled, Math.min(now, Math.max(...times))) + 12 * 3600_000;
  const anySettled = settled.length > 0;

  const myBets = boardBets.filter((b) => b.mine).reverse();
  const slate = findSlate(league.slate);

  const openBets = myBets.filter((b) => b.status === "open").length;

  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-28 sm:px-6 sm:pt-8 lg:pb-12">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="cv-label">{slate?.short}</p>
            <h1 className="cv-wordmark mt-1 text-3xl leading-none break-words sm:text-5xl">{league.name}</h1>
          </div>
          <InviteButton path={`/covered/join/${league.inviteCode}`} />
        </div>

        <section className="cv-panel mt-4 overflow-hidden border-[color-mix(in_srgb,var(--cv-accent)_40%,var(--cv-line))]">
          <div className="flex items-end justify-between gap-3 p-4">
            <div>
              <p className="cv-label">{t.balance}</p>
              <p className="cv-num mt-1 text-4xl font-bold sm:text-5xl">
                <Chip /> {chips(me.balance)}
              </p>
            </div>
            <div className="text-right">
              <p className="cv-label">{t.profit}</p>
              <p className={`cv-num mt-1 text-xl font-bold ${me.profit > 0 ? "cv-up" : me.profit < 0 ? "cv-down" : ""}`}>
                {signedChips(me.profit)}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 border-t border-[var(--cv-line)] text-sm">
            <div className="flex items-baseline justify-between gap-2 px-4 py-2.5">
              <dt className="text-[var(--cv-dim)]">{t.inPlay}</dt>
              <dd className="cv-num font-semibold">{chips(me.inPlay)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-l border-[var(--cv-line)] px-4 py-2.5">
              <dt className="text-[var(--cv-dim)]">{t.record}</dt>
              <dd className="cv-num font-semibold">
                {me.wins}-{me.losses}
              </dd>
            </div>
          </dl>
        </section>

        {canRebuy(me) && (
          <form action={rebuyAction} className="cv-panel mt-3 space-y-3 p-4">
            <p className="text-sm text-[var(--cv-dim)]">{t.rebuyHint}</p>
            <input type="hidden" name="league" value={league.code} />
            <button className="cv-btn w-full sm:w-auto">{t.rebuy(chips(league.startingChips))}</button>
          </form>
        )}

        <div className="mt-6">
          <LeagueTabs
            openBets={openBets}
            games={
              <>
                <h2 className="mb-3 hidden text-xl font-bold lg:block">{t.games}</h2>
                <Board league={league.code} games={games} bets={boardBets} balance={me.balance} now={now} />
              </>
            }
            standings={
              <div className="space-y-6">
                <section className="cv-panel p-4">
                  <h2 className="cv-label">{t.standings}</h2>
                  <div className="mt-2">
                    <Standings league={league.code} rows={standings} />
                  </div>
                </section>
                <section className="cv-panel p-4">
                  <h2 className="cv-label">{t.chart}</h2>
                  {anySettled ? (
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
              <section className="cv-panel p-4">
                <h2 className="cv-label">{t.yourBets}</h2>
                {myBets.length === 0 ? (
                  <p className="mt-2 text-sm text-[var(--cv-dim)]">{t.noBets}</p>
                ) : (
                  <ul className="mt-1 divide-y divide-[var(--cv-line)]">
                    {myBets.map((b) => {
                      const g = gameById.get(b.gameId);
                      return g ? (
                        <li key={b.id} className="py-2.5">
                          <p className="text-xs text-[var(--cv-dim)]">
                            {copy.home.matchup(g.away?.short ?? "", g.home?.short ?? "")} · <LocalTime iso={g.kickoff} />
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                            <BetLine bet={b} game={g} />
                          </p>
                        </li>
                      ) : null;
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
