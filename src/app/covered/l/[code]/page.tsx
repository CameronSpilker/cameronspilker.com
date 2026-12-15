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

  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="cv-label">{slate?.label}</p>
            <h1 className="cv-wordmark mt-1 text-4xl sm:text-5xl">{league.name}</h1>
          </div>
          <InviteButton path={`/covered/join/${league.inviteCode}`} />
        </div>

        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label={t.balance} big>
            <Chip /> {chips(me.balance)}
          </Stat>
          <Stat label={t.inPlay}>{chips(me.inPlay)}</Stat>
          <Stat label={t.profit}>
            <span className={me.profit > 0 ? "cv-up" : me.profit < 0 ? "cv-down" : ""}>{signedChips(me.profit)}</span>
          </Stat>
          <Stat label={t.record}>
            {me.wins}-{me.losses}
          </Stat>
        </section>

        {canRebuy(me) && (
          <form action={rebuyAction} className="cv-panel mt-3 flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="max-w-md text-sm text-[var(--cv-dim)]">{t.rebuyHint}</p>
            <input type="hidden" name="league" value={league.code} />
            <button className="cv-btn">{t.rebuy(chips(league.startingChips))}</button>
          </form>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0">
            <h2 className="mb-4 text-xl font-bold">{t.games}</h2>
            <Board league={league.code} games={games} bets={boardBets} balance={me.balance} now={now} />
          </div>

          <aside className="min-w-0 space-y-6">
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

            <section className="cv-panel p-4">
              <h2 className="cv-label">{t.yourBets}</h2>
              {myBets.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--cv-dim)]">{t.noBets}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {myBets.map((b) => {
                    const g = gameById.get(b.gameId);
                    return g ? (
                      <li key={b.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <BetLine bet={b} game={g} />
                      </li>
                    ) : null;
                  })}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}

function Stat({ label, big = false, children }: { label: string; big?: boolean; children: React.ReactNode }) {
  return (
    <div className={`cv-panel p-4 ${big ? "border-[color-mix(in_srgb,var(--cv-accent)_45%,var(--cv-line))]" : ""}`}>
      <p className="cv-label">{label}</p>
      <p className={`cv-num mt-1 font-bold ${big ? "text-3xl" : "text-2xl"}`}>{children}</p>
    </div>
  );
}
