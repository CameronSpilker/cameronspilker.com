import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { NewLeagueForm } from "@/components/covered/NewLeagueForm";
import { covered as copy } from "@/content/covered";
import { isAdminEmail } from "@/lib/covered/server/db";
import { openSlates } from "@/lib/covered/slates";
import { renderTime } from "@/lib/covered/server/sync";
import { requireProfile } from "../session";

export const dynamic = "force-dynamic";

/** Anyone already in Covered can start a league; getting in took an invite. */
export default async function NewLeague() {
  const user = await requireProfile("/covered/new");
  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
        <h1 className="cv-wordmark text-4xl">{copy.newLeague.title}</h1>
        <NewLeagueForm slates={openSlates(renderTime()).map((s) => ({ key: s.key, label: s.label, note: s.note ?? null, from: s.from, to: s.to }))} />
      </main>
    </>
  );
}
