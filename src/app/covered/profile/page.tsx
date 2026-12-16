import Link from "next/link";
import { CoveredChrome, currentLeague } from "@/components/covered/CoveredChrome";
import { ProfileForm } from "@/components/covered/ProfileForm";
import { covered as copy } from "@/content/covered";
import { safeNext } from "@/lib/covered/server/auth";
import { teamOptions } from "@/lib/covered/server/teams";
import { requireUser } from "../session";

export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const user = await requireUser();
  const { welcome, next } = await searchParams;
  const [teams, league] = await Promise.all([teamOptions(), user.username ? currentLeague(user.id) : null]);
  return (
    <>
      <CoveredChrome user={user} />
      <main className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
        <h1 className="cv-wordmark text-4xl">{copy.profile.title}</h1>
        {(welcome || !user.username) && <p className="mt-2 text-[var(--cv-dim)]">{copy.profile.welcome}</p>}
        <ProfileForm user={user} teams={teams} next={welcome || !user.username ? safeNext(next) : ""} />
        {league && (
          <section className="cv-panel cv-ticket mt-8 flex flex-wrap items-center justify-between gap-3 p-4 px-5">
            <div className="min-w-0">
              <h2 className="cv-wide text-base uppercase">{copy.tour.replayTitle}</h2>
              <p className="mt-0.5 text-sm text-[var(--cv-dim)]">{copy.tour.replayBody}</p>
            </div>
            <Link href={`/covered/l/${league}?tour=1`} className="cv-btn-ghost">
              {copy.tour.replay}
            </Link>
          </section>
        )}
      </main>
    </>
  );
}
