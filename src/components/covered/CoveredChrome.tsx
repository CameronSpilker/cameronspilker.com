import Link from "next/link";
import { covered as copy } from "@/content/covered";
import type { User } from "@/lib/covered/server/auth";
import { Avatar } from "./Avatar";
import { ChipMark } from "./ChipMark";

/**
 * The bar across the top of every Covered page. Built for a phone first: the
 * mark, a way to your lifetime bets, and your photo as the way to your
 * profile (where sign out lives).
 */
export function CoveredChrome({ user, admin = false }: { user: User | null; admin?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--cv-line)] bg-[var(--cv-felt)] pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={user ? "/covered/home" : "/covered"} className="flex items-center gap-2" aria-label={copy.name}>
          <ChipMark size={26} />
          <Wordmark className="text-[1.35rem]" />
        </Link>
        {user && (
          <nav className="flex items-center gap-1 text-sm sm:gap-2">
            {admin && (
              <Link href="/covered/admin" className="cv-label rounded-full px-3 py-2 hover:text-[var(--cv-text)]">
                {copy.nav.admin}
              </Link>
            )}
            <Link href="/covered/bets" className="cv-label rounded-full px-3 py-2 hover:text-[var(--cv-text)]">
              {copy.nav.myBets}
            </Link>
            <Link href="/covered/profile" aria-label={copy.nav.profile} className="ml-1 rounded-full p-1">
              <Avatar userId={user.id} avatarAt={user.avatarAt} name={user.displayName} color={user.favTeamColor} size={32} />
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

/** COVER in cream, ED in gold: the last two letters are the point. */
export function Wordmark({ className = "" }: { className?: string }) {
  const name = copy.name.toUpperCase();
  return (
    <span className={`cv-wordmark leading-none ${className}`} aria-hidden="true">
      {name.slice(0, -2)}
      <span className="text-[var(--cv-gold)]">{name.slice(-2)}</span>
    </span>
  );
}
