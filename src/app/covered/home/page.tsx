import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import { findSlate } from "@/lib/covered/slates";
import { freshen, renderTime } from "@/lib/covered/server/sync";
import { isOpen, leagueForMember, markSeen, myLeagues } from "@/lib/covered/server/store";
import { leagueCatchUp, leagueView } from "@/lib/covered/server/view";
import { CoveredChrome, currentLeague } from "@/components/covered/CoveredChrome";
import { Chip3D } from "@/components/covered/Chips";
import { LeagueHero } from "@/components/covered/LeagueHero";
import { LiveRefresh } from "@/components/covered/LiveRefresh";
import { BetStub } from "@/components/covered/BetStub";
import { LatestFinals } from "@/components/covered/HomeSections";
import { PickList } from "@/components/covered/PickList";
import { CatchUp } from "@/components/covered/CatchUp";
import { RevealCard } from "@/components/covered/Reveal";
import { Standings } from "@/components/covered/Standings";
import { requireProfile } from "../session";
import { ArrowRight } from "@/components/covered/Icons";

export const dynamic = "force-dynamic";

/**
 * The first thing you see, for your league (the one you opened last): how
 * your chips are doing, the games you can still pick (one tap into the slip),
 * what you have riding, where everyone stands and how the latest games ended. It refreshes itself, so a game that ends
 * while it is open settles and shows up here.
 */
export default async function CoveredHome() {
  const user = await requireProfile();
  const [leagues, current] = await Promise.all([myLeagues(user.id), currentLeague(user.id)]);
  const t = copy.home;
  // The league you opened last (the same one the bottom bar's Games opens), else your first.
  const primary = current ? await leagueForMember(current, user.id) : null;
  const others = leagues.filter((l) => l.code !== primary?.code);

  if (primary) await freshen(primary.slate);
  const [view, since] = primary ? await Promise.all([leagueView(primary, user.id), markSeen(primary.id, user.id)]) : [null, null];
  const now = renderTime();
  const catchUp = view ? leagueCatchUp(view, user.id, since) : null;

  const live = view?.games.some((g) => g.state === "in") ?? false;
  const picked = new Set(view?.myBets.filter((b) => b.status !== "void").map((b) => b.gameId));
  const open = view?.games.filter((g) => isOpen(g, now)) ?? [];
  const toPick = open.filter((g) => !picked.has(g.id));
  const riding = view?.myBets.filter((b) => b.status === "open") ?? [];
  const finals = (view?.games.filter((g) => g.state === "post") ?? []).slice(-3).reverse();
  const gameById = new Map(view?.games.map((g) => [g.id, g]));
  // Games under way with picks in this league, newest kickoff first: the moment the picks come out.
  const revealed = (view?.games ?? [])
    .filter((g) => Date.parse(g.kickoff) <= now && (g.state === "pre" || g.state === "in"))
    .filter((g) => view!.boardBets.some((b) => b.gameId === g.id && b.status !== "void"))
    .reverse()
    .slice(0, 3);

  // The top five, and you, wherever you are.
  const top = view ? view.ranked.slice(0, 5) : [];
  const meRow = view?.ranked.find((r) => r.me);
  const rows = meRow && !top.includes(meRow) ? [...top, meRow] : top;

  return (
    <>
      <CoveredChrome user={user} here="home" />
      <LiveRefresh seconds={live ? 30 : 90} />
      {primary && <CatchUp data={catchUp} pick={{ href: `/covered/l/${primary.code}`, open: toPick.length }} />}
      <main className="mx-auto w-full max-w-2xl px-4 pt-3 sm:px-6 sm:pt-8">
        {!primary || !view ? (
          <>
            <h1 className="cv-wide text-3xl uppercase">{t.greeting(user.displayName.split(" ")[0])}</h1>
            <p className="cv-panel mt-4 p-5 text-[var(--cv-dim)]">{t.noLeagues}</p>
            <Link href="/covered/new" className="cv-btn mt-4 w-full py-3">
              {t.newLeague}
            </Link>
          </>
        ) : (
          <>
            <Link href={`/covered/l/${primary.code}`} className="cv-label flex items-center justify-between gap-3 hover:text-[var(--cv-text)]">
              <span className="min-w-0 leading-snug">
                {primary.name} · {findSlate(primary.slate)?.short}
              </span>
              <span className="shrink-0">
                {t.openLeague} <ArrowRight size={11} />
              </span>
            </Link>
            <div className="mt-2">
              <LeagueHero
                balance={view.me.balance}
                profit={view.me.profit}
                rank={view.myRank}
                players={view.people.length}
                inPlay={view.me.inPlay}
                wins={view.me.wins}
                losses={view.me.losses}
                streak={view.myStreak}
                startingChips={primary.startingChips}
                spark={view.spark}
              />
            </div>

            {revealed.length > 0 && (
              <Section title={copy.reveal.homeTitle} count={revealed.length} more={{ href: `/covered/l/${primary.code}`, label: t.allGames }}>
                <div className="space-y-3">
                  {revealed.map((g) => (
                    <RevealCard key={g.id} game={g} bets={view.boardBets.filter((b) => b.gameId === g.id)} />
                  ))}
                </div>
              </Section>
            )}

            <Section title={t.makePicks} count={toPick.length} more={{ href: `/covered/l/${primary.code}`, label: t.allGames }}>
              {toPick.length > 0 ? (
                <>
                  <PickList league={primary.code} games={toPick.slice(0, 4)} now={now} />
                  <p className="mt-2 text-xs text-[var(--cv-dim)]">{copy.game.chanceNote}</p>
                </>
              ) : (
                <p className="cv-tile p-4 text-sm text-[var(--cv-dim)]">{open.length > 0 ? t.allPicked : t.noOpenGames}</p>
              )}
            </Section>

            {riding.length > 0 && (
              <Section title={t.riding} count={riding.length}>
                <ul className="space-y-3">
                  {riding.map((b) => {
                    const g = gameById.get(b.gameId);
                    return g ? <BetStub key={b.id} bet={b} game={g} startingChips={primary.startingChips} /> : null;
                  })}
                </ul>
              </Section>
            )}

            <Section title={t.standings} more={{ href: `/covered/l/${primary.code}?tab=standings`, label: t.fullStandings }}>
              <div className="cv-panel p-4 pt-3">
                <Standings league={primary.code} rows={rows} />
              </div>
            </Section>

            {finals.length > 0 && (
              <Section title={t.finals}>
                <LatestFinals games={finals} myBets={view.myBets} />
              </Section>
            )}

            {others.length > 0 && (
              <Section title={t.otherLeagues}>
                <ul className="grid gap-3">
                  {others.map((l) => (
                    <li key={l.code}>
                      <Link href={`/covered/l/${l.code}`} className="cv-panel flex items-center gap-3 p-4">
                        <Chip3D size={34} />
                        <span className="min-w-0 flex-1">
                          <span className="cv-label block leading-snug">
                            {findSlate(l.slate)?.short} · {t.players(l.members)}
                          </span>
                          <span className="cv-wide block text-lg leading-tight break-words">{l.name}</span>
                        </span>
                        <span className="text-right">
                          <span className="cv-wide block text-xl">{chips(l.balance)}</span>
                          <span className={`cv-num block text-xs font-bold ${l.profit > 0 ? "cv-up" : l.profit < 0 ? "cv-down" : "text-[var(--cv-dim)]"}`}>
                            {l.profit === 0 ? "0" : signedChips(l.profit)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Link href="/covered/new" className="cv-btn-ghost mt-8 w-full py-3">
              {t.newLeague}
            </Link>
          </>
        )}
      </main>
    </>
  );
}

function Section({
  title,
  count,
  more,
  children,
}: {
  title: string;
  count?: number;
  more?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="cv-label flex items-center gap-2">
          {title}
          {count !== undefined && count > 0 && (
            <span className="cv-num grid h-5 min-w-5 place-items-center rounded-full bg-[var(--cv-gold)] px-1.5 text-[0.6875rem] tracking-normal text-[var(--cv-ink)]">
              {count}
            </span>
          )}
        </h2>
        {more && (
          <Link href={more.href} className="cv-label shrink-0 hover:text-[var(--cv-text)]">
            {more.label} <ArrowRight size={11} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
