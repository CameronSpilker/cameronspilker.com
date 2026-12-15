import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { ProfileForm } from "@/components/covered/ProfileForm";
import { covered as copy } from "@/content/covered";
import { safeNext } from "@/lib/covered/server/auth";
import { isAdminEmail } from "@/lib/covered/server/db";
import { teamOptions } from "@/lib/covered/server/teams";
import { requireUser } from "../session";

export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const user = await requireUser();
  const { welcome, next } = await searchParams;
  const teams = await teamOptions();
  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
        <h1 className="cv-wordmark text-4xl">{copy.profile.title}</h1>
        {(welcome || !user.username) && <p className="mt-2 text-[var(--cv-dim)]">{copy.profile.welcome}</p>}
        <ProfileForm user={user} teams={teams} next={welcome || !user.username ? safeNext(next) : ""} />
      </main>
    </>
  );
}
