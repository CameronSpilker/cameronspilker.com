import Link from "next/link";
import { covered as copy } from "@/content/covered";
import type { User } from "@/lib/covered/server/auth";
import { Avatar } from "./Avatar";
import { ChipMark } from "./ChipMark";

/** The bar across the top of every Covered page. */
export function CoveredChrome({ user, admin = false }: { user: User | null; admin?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--cv-line)] bg-[color-mix(in_srgb,var(--cv-bg)_85%,transparent)] backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={user ? "/covered/home" : "/covered"} className="flex items-center gap-2">
          <ChipMark size={26} />
          <span className="cv-wordmark text-xl text-[var(--cv-text)]">{copy.name}</span>
        </Link>
        {user && (
          <nav className="flex items-center gap-1 text-sm sm:gap-2">
            {admin && (
              <Link href="/covered/admin" className="rounded-full px-3 py-1.5 text-[var(--cv-dim)] hover:text-[var(--cv-text)]">
                {copy.nav.admin}
              </Link>
            )}
            <form action="/covered/auth/signout" method="post">
              <button className="rounded-full px-3 py-1.5 text-[var(--cv-dim)] hover:text-[var(--cv-text)]">{copy.nav.signOut}</button>
            </form>
            <Link href="/covered/profile" aria-label={copy.nav.profile} className="ml-1">
              <Avatar userId={user.id} avatarAt={user.avatarAt} name={user.displayName} color={user.favTeamColor} size={32} />
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
