import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { findSlate } from "@/lib/covered/slates";
import { Check, ChevronDown, Plus, Sliders } from "./Icons";
import { InviteButton } from "./InviteButton";
import { RulesButton } from "./Rules";

type LeagueLink = { code: string; name: string; slate: string };
type ThisLeague = LeagueLink & { startingChips: number; addedChips: number };

/**
 * The top of a league's page, saying plainly which league this is. Its name
 * opens a list of your other leagues (a `details`, so it works before any
 * script loads), and beside it sit the rules, the league's settings and its
 * invite.
 */
export function LeagueBar({
  league,
  leagues,
  inviteCode,
  settingsHref,
}: {
  league: ThisLeague;
  leagues: LeagueLink[];
  inviteCode: string;
  settingsHref: string;
}) {
  const t = copy.leagueBar;
  return (
    <div className="mb-3 flex items-start justify-between gap-2">
      <details className="cv-switch group relative min-w-0">
        <summary data-tour="league" className="flex cursor-pointer list-none items-start gap-1.5 rounded-md py-1 pr-1 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="cv-label block leading-snug">
              {t.league} · {findSlate(league.slate)?.short}
            </span>
            <span className="cv-wide block text-base leading-tight break-words uppercase min-[360px]:text-lg sm:text-xl">{league.name}</span>
          </span>
          <ChevronDown size={16} className="mt-[1.15rem] text-[var(--cv-dim)] transition-transform group-open:rotate-180" />
          <span className="sr-only">{t.switch}</span>
        </summary>
        <div className="cv-panel absolute top-full left-0 z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] p-2">
          <p className="cv-label px-2 pt-1 pb-2">{t.yourLeagues}</p>
          <ul>
            {leagues.map((l) => (
              <li key={l.code}>
                <Link
                  href={`/covered/l/${l.code}`}
                  aria-current={l.code === league.code ? "page" : undefined}
                  className="flex items-center gap-2 rounded-md px-2 py-2.5 hover:bg-[var(--cv-glass)]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-tight break-words">{l.name}</span>
                    <span className="cv-label block">{findSlate(l.slate)?.short}</span>
                  </span>
                  {l.code === league.code && <Check size={14} className="text-[var(--cv-accent)]" />}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/covered/new"
            className="mt-1 flex items-center gap-2 rounded-md border-t border-[var(--cv-line)] px-2 pt-3 pb-2 text-sm font-bold"
          >
            <Plus size={14} /> {copy.home.newLeague}
          </Link>
        </div>
      </details>
      <div className="flex shrink-0 items-center gap-2">
        <RulesButton startingChips={league.startingChips} addedChips={league.addedChips} />
        <Link href={settingsHref} className="cv-btn-ghost px-3 sm:px-4" aria-label={t.settings}>
          <Sliders size={16} />
          <span className="hidden sm:inline">{t.settings}</span>
        </Link>
        <InviteButton path={`/covered/join/${inviteCode}`} compact />
      </div>
    </div>
  );
}
