import Link from "next/link";
import { notFound } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import { isAdminEmail } from "@/lib/covered/server/db";
import { games as loadGames, leagueForMember, members as loadMembers, visibleBets } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { BadgedAvatar, LeaderChip, StreakChip } from "@/components/covered/Badges";
import { leagueBadgeMap } from "@/lib/covered/server/view";
import { BetStub, BetSummary } from "@/components/covered/BetStub";
import { Chip3D } from "@/components/covered/Chips";
import { requireProfile } from "../../../../session";
import { ArrowLeft } from "@/components/covered/Icons";

export const dynamic = "force-dynamic";

/** One player in a league: their chips, record and every bet that has locked. */
export default async function PlayerPage({ params }: { params: Promise<{ code: string; username: string }> }) {
  const { code, username } = await params;
  const user = await requireProfile();
  const league = await leagueForMember(code, user.id);
  if (!league) notFound();
  const [people, games, bets] = await Promise.all([loadMembers(league.id), loadGames(league.slate, league.id), visibleBets(league.id, user.id)]);
  const p = people.find((m) => m.username === username);
  if (!p) notFound();
  const gameById = new Map(games.map((g) => [g.id, g]));
  const theirs = bets.filter((b) => b.userId === p.userId).reverse();
  const badge = leagueBadgeMap(people, games, bets).get(p.userId);
  const t = copy.player;

  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-2xl px-4 py-4 sm:px-6 sm:py-10">
        <Link href={`/covered/l/${league.code}`} className="cv-label hover:text-[var(--cv-text)]">
          <ArrowLeft size={11} /> {t.back(league.name)}
        </Link>
        <div className="mt-5 flex items-center gap-7">
          <span className="rounded-full p-[3px] ring-2 ring-[var(--cv-gold)]">
            <BadgedAvatar badge={badge} userId={p.userId} avatarAt={p.avatarAt} name={p.displayName} color={p.favTeamColor} size={72} />
          </span>
          <div className="min-w-0">
            <h1 className="cv-wide truncate text-3xl uppercase sm:text-4xl">{p.displayName}</h1>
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

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="flex items-center gap-2.5">
            <Chip3D size={40} />
            <span className="cv-wide text-5xl leading-none">
              <span className="sr-only">{copy.league.balance}: </span>
              {chips(p.balance + p.inPlay)}
            </span>
          </p>
          <span
            className={`cv-pill ${p.profit > 0 ? "bg-[var(--cv-win-solid)] text-white" : p.profit < 0 ? "bg-[var(--cv-loss-solid)] text-white" : ""}`}
          >
            {p.profit === 0 ? copy.league.even : signedChips(p.profit)}
          </span>
        </div>

        {(badge?.leader || badge?.tier) && (
          <section className="mt-6">
            <h2 className="cv-label">{copy.badges.title}</h2>
            <ul className="mt-3 flex flex-wrap gap-6">
              {badge.leader && (
                <li className="flex flex-col items-center gap-1">
                  <LeaderChip size={130} />
                  <span className="cv-wide text-sm">{copy.badges.leader}</span>
                </li>
              )}
              {badge.tier && (
                <li className="flex flex-col items-center gap-1">
                  <StreakChip tier={badge.tier} n={badge.streak} size={130} />
                  <span className="cv-wide text-sm">{copy.badges[badge.tier]}</span>
                </li>
              )}
            </ul>
          </section>
        )}

        <section className="mt-6 space-y-4">
          <h2 className="cv-label">{t.bets}</h2>
          <BetSummary bets={theirs} />
          {theirs.length === 0 ? (
            <p className="cv-tile p-4 text-sm text-[var(--cv-dim)]">{t.none}</p>
          ) : (
            <ul className="space-y-3">
              {theirs.map((b) => {
                const g = gameById.get(b.gameId);
                return g ? <BetStub key={b.id} bet={b} game={g} startingChips={league.startingChips} /> : null;
              })}
            </ul>
          )}
          {p.userId !== user.id && <p className="text-xs text-[var(--cv-dim)]">{t.hidden}</p>}
        </section>
      </main>
    </>
  );
}
