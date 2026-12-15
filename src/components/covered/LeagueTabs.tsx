"use client";

import { useState } from "react";
import { covered as copy } from "@/content/covered";

type Tab = "games" | "standings" | "bets";

/**
 * On a phone, a league is three screens behind a tab bar at the bottom, where
 * a thumb already is: the games, the standings, your bets. From the lg
 * breakpoint up all three show at once, games beside a sidebar, and the bar
 * goes away.
 */
export function LeagueTabs({
  games,
  standings,
  bets,
  openBets,
}: {
  games: React.ReactNode;
  standings: React.ReactNode;
  bets: React.ReactNode;
  /** A count on the Bets tab, so an open bet is never out of mind. */
  openBets: number;
}) {
  const [tab, setTab] = useState<Tab>("games");
  const t = copy.league.tabs;
  const pane = (name: Tab) => (tab === name ? "block" : "hidden lg:block");
  const pick = (name: Tab) => {
    setTab(name);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <div className="lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <div className={`min-w-0 ${pane("games")}`}>{games}</div>
        <aside className="min-w-0 space-y-6">
          <div className={pane("standings")}>{standings}</div>
          <div className={pane("bets")}>{bets}</div>
        </aside>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--cv-line)] bg-[color-mix(in_srgb,var(--cv-felt-deep)_94%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label={copy.league.games}
      >
        <div className="mx-auto grid max-w-md grid-cols-3">
          {(
            [
              ["games", t.games, GamesIcon],
              ["standings", t.standings, TrophyIcon],
              ["bets", t.bets, SlipIcon],
            ] as const
          ).map(([name, label, Icon]) => (
            <button
              key={name}
              onClick={() => pick(name)}
              aria-current={tab === name ? "page" : undefined}
              className={`cv-num relative flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold ${
                tab === name ? "text-[var(--cv-gold)]" : "text-[var(--cv-dim)]"
              }`}
            >
              <Icon />
              {label}
              {name === "bets" && openBets > 0 && (
                <span className="cv-num absolute top-2 left-[calc(50%+6px)] grid h-4 min-w-4 place-items-center rounded-full bg-[var(--cv-loss-solid)] px-1 text-[0.625rem] font-bold text-white">
                  {openBets}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}

const icon = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  "aria-hidden": true,
} as const;

function GamesIcon() {
  return (
    <svg {...icon}>
      <ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-35 12 12)" />
      <path d="M9.5 14.5l5-5M10.5 11.5l2 2M12 10l2 2" strokeLinecap="round" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg {...icon}>
      <path
        d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SlipIcon() {
  return (
    <svg {...icon}>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
