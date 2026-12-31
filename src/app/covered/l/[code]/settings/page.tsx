import Link from "next/link";
import { notFound } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { findSlate } from "@/lib/covered/slates";
import { isAdminEmail } from "@/lib/covered/server/db";
import { canManage, leagueForMember, members as loadMembers } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { AddChipsForm } from "@/components/covered/AddChipsForm";
import { Avatar } from "@/components/covered/Avatar";
import { InviteButton } from "@/components/covered/InviteButton";
import { LeagueSettingsForm } from "@/components/covered/LeagueSettingsForm";
import { ArrowLeft } from "@/components/covered/Icons";
import { RulesList } from "@/components/covered/Rules";
import { requireProfile } from "../../../session";

export const dynamic = "force-dynamic";

/**
 * A league's settings: its rules, its invite and everyone in it. Every member
 * can read it; only the person who started the league (or an admin) can
 * change the name or add chips to every player.
 */
export default async function LeagueSettingsPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await requireProfile(`/covered/l/${code}/settings`);
  const league = await leagueForMember(code, user.id);
  if (!league) notFound();
  const people = await loadMembers(league.id);
  const admin = isAdminEmail(user.email);
  const editable = canManage(league, user, admin);
  const maker = people.find((p) => p.userId === league.createdBy);
  const t = copy.settings;

  return (
    <>
      <CoveredChrome user={user} />
      <main className="mx-auto w-full max-w-lg px-4 pt-4 sm:px-6 sm:pt-8">
        <Link href={`/covered/l/${league.code}`} className="cv-label hover:text-[var(--cv-text)]">
          <ArrowLeft size={11} /> {t.back(league.name)}
        </Link>
        <h1 className="cv-wide mt-4 text-3xl uppercase">{t.title}</h1>
        <p className="mt-1 text-sm text-[var(--cv-dim)]">{t.lede}</p>

        <section className="cv-panel mt-6 space-y-4 p-5">
          <h2 className="cv-label">{t.rules}</h2>
          <RulesList startingChips={league.startingChips} addedChips={league.addedChips} />
          <div className="border-t border-[var(--cv-line)]" />
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
            <dt className="cv-label pt-0.5">{t.games}</dt>
            <dd className="font-bold">{findSlate(league.slate)?.label ?? league.slate}</dd>
            <dt className="cv-label pt-0.5">{t.chips}</dt>
            <dd>
              <span className="font-bold">{chips(league.startingChips)}</span>
              <span className="block text-[var(--cv-dim)]">{t.chipsFixed}</span>
            </dd>
            {league.addedChips > 0 && (
              <>
                <dt className="cv-label pt-0.5">{t.added}</dt>
                <dd>
                  <span className="font-bold">{chips(league.addedChips)}</span>
                  <span className="block text-[var(--cv-dim)]">{t.addedNote}</span>
                </dd>
              </>
            )}
          </dl>
          {editable ? (
            <div className="border-t border-[var(--cv-line)] pt-4">
              <p className="mb-4 text-sm text-[var(--cv-dim)]">{league.createdBy === user.id ? t.youCanChange : t.adminCanChange}</p>
              <LeagueSettingsForm code={league.code} name={league.name} />
            </div>
          ) : (
            maker && <p className="border-t border-[var(--cv-line)] pt-4 text-sm text-[var(--cv-dim)]">{t.whoCanChange(maker.displayName)}</p>
          )}
        </section>

        {editable && (
          <section className="cv-panel mt-6 space-y-4 p-5">
            <div>
              <h2 className="cv-label">{copy.addChips.title}</h2>
              <p className="mt-1 text-sm text-[var(--cv-dim)]">{copy.addChips.body}</p>
            </div>
            <AddChipsForm code={league.code} players={people.length} />
          </section>
        )}

        <section className="mt-6 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="cv-label">{t.invite}</h2>
            <p className="mt-1 text-sm text-[var(--cv-dim)]">{t.inviteBody}</p>
          </div>
          <InviteButton path={`/covered/join/${league.inviteCode}`} />
        </section>

        <section className="mt-8">
          <h2 className="cv-label">{t.players(people.length)}</h2>
          <ul className="cv-panel mt-3 divide-y divide-[var(--cv-line)] px-4">
            {people.map((p) => (
              <li key={p.userId}>
                <Link href={`/covered/l/${league.code}/p/${p.username}`} className="flex items-center gap-3 py-3">
                  <Avatar userId={p.userId} avatarAt={p.avatarAt} name={p.displayName} color={p.favTeamColor} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-tight break-words">
                      {p.displayName}
                      {p.userId === user.id && <span className="cv-label ml-2">{t.you}</span>}
                    </span>
                    <span className="cv-num block text-xs text-[var(--cv-dim)]">
                      @{p.username}
                      {p.userId === league.createdBy && ` · ${t.started}`}
                      {p.rebuys > 0 && ` · ${t.rebought}`}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="cv-label block">{t.stack}</span>
                    <span className="cv-wide block">{chips(p.balance + p.inPlay)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
