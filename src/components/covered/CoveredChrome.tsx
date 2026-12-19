import Link from "next/link";
import { cookies } from "next/headers";
import { covered as copy } from "@/content/covered";
import type { User } from "@/lib/covered/server/auth";
import { isAdminEmail } from "@/lib/covered/server/db";
import { currentLeagueCode } from "@/lib/covered/server/store";
import { AppNav, type NavKey } from "./AppNav";
import { Avatar } from "./Avatar";
import { ChipMark } from "./ChipMark";
import { ChipO } from "./Chips";

/** Remembers the league you opened last, so Games and Standings go back to it. */
export const LEAGUE_COOKIE = "cv_league";

/** The league "your league" means right now: last opened, else first joined. */
export async function currentLeague(userId: string): Promise<string | null> {
  const preferred = (await cookies()).get(LEAGUE_COOKIE)?.value;
  return currentLeagueCode(userId, preferred);
}

/**
 * The bars around every Covered page. Along the top: the mark, which goes
 * home, and your photo, which goes to your profile (where sign out lives).
 * Along the bottom, once you are signed in with a profile, the same bar on
 * every page (`AppNav`), with `here` lit. A league page draws its own copy of
 * that bar, which switches its tabs, so it passes `bar={false}`.
 */
export async function CoveredChrome({ user, here = null, bar = true }: { user: User | null; here?: NavKey | null; bar?: boolean }) {
  const showBar = bar && user !== null && user.username !== null;
  const league = showBar && user ? await currentLeague(user.id) : null;
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--cv-line)] bg-[var(--cv-felt)] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={user ? "/covered/home" : "/covered"} className="flex items-center gap-2" aria-label={copy.name}>
            <ChipMark size={26} />
            <Wordmark className="text-[1.35rem]" />
          </Link>
          {user && (
            <Link href="/covered/profile" aria-label={copy.nav.profile} className="rounded-full p-1">
              <Avatar userId={user.id} avatarAt={user.avatarAt} name={user.displayName} color={user.favTeamColor} size={32} />
            </Link>
          )}
        </div>
      </header>
      {showBar && user && <AppNav league={league} admin={isAdminEmail(user.email)} active={here} />}
    </>
  );
}

/** COVER in cream, ED in gold: the last two letters are the point. The O is a chip. */
export function Wordmark({ className = "" }: { className?: string }) {
  const name = copy.name.toUpperCase();
  const o = name.indexOf("O");
  const head = name.slice(0, -2);
  return (
    <span className={`cv-wordmark leading-none whitespace-nowrap ${className}`} aria-hidden="true">
      {o >= 0 && o < head.length ? (
        <>
          {head.slice(0, o)}
          <ChipO className="mx-[0.02em]" />
          {head.slice(o + 1)}
        </>
      ) : (
        head
      )}
      <span className="text-[var(--cv-gold)]">{name.slice(-2)}</span>
    </span>
  );
}
