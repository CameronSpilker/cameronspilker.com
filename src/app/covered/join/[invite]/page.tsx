import type { Metadata } from "next";
import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { findSlate } from "@/lib/covered/slates";
import { currentUser } from "@/lib/covered/server/auth";
import { setupGaps } from "@/lib/covered/server/db";
import { isMember, leagueByInvite } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { ChipMark } from "@/components/covered/ChipMark";
import { joinLeagueAction } from "../../actions";

export const dynamic = "force-dynamic";

/** An invite link's preview names the league, so the person it was sent to knows what it is. */
export async function generateMetadata({ params }: { params: Promise<{ invite: string }> }): Promise<Metadata> {
  const { invite } = await params;
  const league =
    setupGaps().length === 0 && /^[a-z0-9]{1,24}$/.test(invite) ? await leagueByInvite(invite).catch(() => null) : null;
  if (!league) return {};
  const title = copy.share.inviteTitle(league.name);
  const description = copy.share.inviteDescription(findSlate(league.slate)?.label ?? "", league.members);
  return {
    title,
    description,
    openGraph: { title, description, siteName: copy.metaTitle, url: `/covered/join/${invite}`, type: "website" },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: false },
  };
}

/** Where an invite link lands. Signing in from here is what lets someone new in. */
export default async function JoinPage({ params }: { params: Promise<{ invite: string }> }) {
  const { invite } = await params;
  const t = copy.join;
  const ready = setupGaps().length === 0;
  const league = ready && /^[a-z0-9]{1,24}$/.test(invite) ? await leagueByInvite(invite) : null;
  const user = ready ? await currentUser() : null;
  const member = league && user ? await isMember(league.id, user.id) : false;

  return (
    <>
      <CoveredChrome user={user} />
      <main className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-16 text-center sm:px-6">
        <ChipMark size={64} />
        {!league ? (
          <p className="mt-6 text-[var(--cv-dim)]">{ready ? t.notFound : copy.landing.notSetUp}</p>
        ) : (
          <>
            <h1 className="cv-wordmark mt-6 text-4xl">{t.title(league.name)}</h1>
            <p className="cv-num mt-3 text-sm text-[var(--cv-dim)]">
              {t.body(findSlate(league.slate)?.label ?? "", chips(league.startingChips), league.members)}
            </p>
            <div className="mt-8">
              {!user ? (
                <a href={`/covered/auth/google?next=${encodeURIComponent(`/covered/join/${invite}`)}`} className="cv-btn">
                  {t.signIn}
                </a>
              ) : member ? (
                <div className="space-y-3">
                  <p className="text-[var(--cv-dim)]">{t.already}</p>
                  <Link href={`/covered/l/${league.code}`} className="cv-btn">
                    {t.open}
                  </Link>
                </div>
              ) : (
                <form action={joinLeagueAction}>
                  <input type="hidden" name="invite" value={invite} />
                  <button className="cv-btn">{t.join}</button>
                </form>
              )}
            </div>
            <p className="mt-10 text-xs text-[var(--cv-dim)]">{copy.landing.playMoney}</p>
          </>
        )}
      </main>
    </>
  );
}
