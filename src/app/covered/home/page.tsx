import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import { findSlate } from "@/lib/covered/slates";
import { isAdminEmail } from "@/lib/covered/server/db";
import { freshen } from "@/lib/covered/server/sync";
import { games as loadGames, isOpen, myLeagues } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { Avatar } from "@/components/covered/Avatar";
import { Chip3D } from "@/components/covered/Chips";
import { LocalTime } from "@/components/covered/LocalTime";
import { TeamLogo } from "@/components/covered/TeamLogo";
import { requireProfile } from "../session";

export const dynamic = "force-dynamic";

/** Your own page: every league you are in, and what kicks off next. */
export default async function CoveredHome() {
  const user = await requireProfile();
  const leagues = await myLeagues(user.id);
  const slates = [...new Set(leagues.map((l) => l.slate))];
  await Promise.all(slates.map((s) => freshen(s)));
  const upcoming = (await Promise.all(slates.map((s) => loadGames(s))))
    .flat()
    .filter((g) => isOpen(g))
    .slice(0, 4);
  const t = copy.home;

  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex items-center gap-4">
          <Avatar userId={user.id} avatarAt={user.avatarAt} name={user.displayName} color={user.favTeamColor} size={56} />
          <div>
            <h1 className="cv-wordmark text-3xl sm:text-4xl">{t.greeting(user.displayName.split(" ")[0])}</h1>
            <p className="cv-num text-sm text-[var(--cv-dim)]">@{user.username}</p>
          </div>
        </div>

        <div className="mt-10 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t.leagues}</h2>
          <Link href="/covered/new" className="cv-btn-ghost">
            {t.newLeague}
          </Link>
        </div>

        {leagues.length === 0 ? (
          <p className="cv-panel mt-4 p-5 text-[var(--cv-dim)]">{t.noLeagues}</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {leagues.map((l) => (
              <li key={l.code}>
                <Link href={`/covered/l/${l.code}`} className="cv-panel block p-5 transition-colors hover:border-[var(--cv-accent)]">
                  <p className="cv-label">
                    {findSlate(l.slate)?.short} · {t.players(l.members)}
                  </p>
                  <p className="cv-wide mt-1 text-2xl">{l.name}</p>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <p className="cv-label">{t.balance}</p>
                      <p className="mt-1 flex items-center gap-2">
                        <Chip3D size={30} />
                        <span className="cv-wide text-3xl leading-none">{chips(l.balance)}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="cv-label">{t.profit}</p>
                      <p className={`cv-wide text-xl ${l.profit > 0 ? "cv-up" : l.profit < 0 ? "cv-down" : ""}`}>
                        {signedChips(l.profit)}
                      </p>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {upcoming.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xl font-bold">{t.upNext}</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {upcoming.map((g) => (
                <li key={g.id}>
                  <Link
                    href={`/covered/l/${leagues.find((l) => l.slate === g.slate)?.code ?? ""}`}
                    className="cv-panel flex items-center gap-3 p-4 transition-colors hover:border-[var(--cv-accent)]"
                  >
                    <TeamLogo team={g.away} size={36} />
                    <span className="text-[var(--cv-dim)]">{t.at}</span>
                    <TeamLogo team={g.home} size={36} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{t.matchup(g.away?.short ?? "", g.home?.short ?? "")}</p>
                      <LocalTime iso={g.kickoff} className="text-xs text-[var(--cv-dim)]" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
