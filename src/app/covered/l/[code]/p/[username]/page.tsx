import Link from "next/link";
import { notFound } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import { isAdminEmail } from "@/lib/covered/server/db";
import { games as loadGames, leagueForMember, members as loadMembers, visibleBets } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { Avatar } from "@/components/covered/Avatar";
import { BetLine } from "@/components/covered/Board";
import { Chip } from "@/components/covered/ChipMark";
import { LocalTime } from "@/components/covered/LocalTime";
import { requireProfile } from "../../../../session";

export const dynamic = "force-dynamic";

/** One player in a league: their chips, record and every bet that has locked. */
export default async function PlayerPage({ params }: { params: Promise<{ code: string; username: string }> }) {
  const { code, username } = await params;
  const user = await requireProfile();
  const league = await leagueForMember(code, user.id);
  if (!league) notFound();
  const [people, games, bets] = await Promise.all([loadMembers(league.id), loadGames(league.slate), visibleBets(league.id, user.id)]);
  const p = people.find((m) => m.username === username);
  if (!p) notFound();
  const gameById = new Map(games.map((g) => [g.id, g]));
  const theirs = bets.filter((b) => b.userId === p.userId).reverse();
  const t = copy.player;

  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <Link href={`/covered/l/${league.code}`} className="cv-label hover:text-[var(--cv-text)]">
          {t.back(league.name)}
        </Link>
        <div className="mt-6 flex items-center gap-4">
          <Avatar userId={p.userId} avatarAt={p.avatarAt} name={p.displayName} size={72} />
          <div className="min-w-0">
            <h1 className="cv-wordmark truncate text-3xl sm:text-4xl">{p.displayName}</h1>
            <p className="cv-num flex items-center gap-2 text-sm text-[var(--cv-dim)]">
              @{p.username}
              {p.favTeamLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.favTeamLogo} alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
              )}
              {p.favTeamName}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="cv-panel p-4">
            <p className="cv-label">{copy.league.balance}</p>
            <p className="cv-num mt-1 text-xl font-bold">
              <Chip /> {chips(p.balance + p.inPlay)}
            </p>
          </div>
          <div className="cv-panel p-4">
            <p className="cv-label">{copy.league.profit}</p>
            <p className={`cv-num mt-1 text-xl font-bold ${p.profit > 0 ? "cv-up" : p.profit < 0 ? "cv-down" : ""}`}>
              {signedChips(p.profit)}
            </p>
          </div>
          <div className="cv-panel p-4">
            <p className="cv-label">{copy.league.record}</p>
            <p className="cv-num mt-1 text-xl font-bold">
              {p.wins}-{p.losses}
            </p>
          </div>
        </div>

        <section className="cv-panel mt-6 p-4">
          <h2 className="cv-label">{t.bets}</h2>
          {theirs.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--cv-dim)]">{t.none}</p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--cv-line)]">
              {theirs.map((b) => {
                const g = gameById.get(b.gameId);
                if (!g) return null;
                return (
                  <li key={b.id} className="py-2.5">
                    <p className="text-xs text-[var(--cv-dim)]">
                      {copy.home.matchup(g.away?.short ?? "", g.home?.short ?? "")} · <LocalTime iso={g.kickoff} />
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                      <BetLine bet={b} game={g} />
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          {p.userId !== user.id && <p className="mt-3 text-xs text-[var(--cv-dim)]">{t.hidden}</p>}
        </section>
      </main>
    </>
  );
}
