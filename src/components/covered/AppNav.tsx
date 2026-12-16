"use client";

import Link from "next/link";
import { covered as copy } from "@/content/covered";

export type NavKey = "home" | "games" | "standings" | "bets" | "admin" | "report";
export type Tab = "games" | "standings" | "bets";

/**
 * The bar along the bottom of every signed in page, where a thumb already is.
 * It is the same bar everywhere, so it always says where you are: the lit
 * item is this page.
 *
 * Everyone gets Home, the games and standings of their league, and My bets.
 * Admins get Admin and the Report after a rule, so it is plain those two are
 * theirs alone. Inside a league, Games, Standings and My bets switch its tabs
 * in place (`onTab`) rather than loading a page.
 */
export function AppNav({
  league,
  admin,
  active,
  openBets = 0,
  onTab,
}: {
  /** The league Games and Standings open, or null for someone in none. */
  league: string | null;
  admin: boolean;
  active: NavKey | null;
  /** A count on My bets, so an open bet is never out of mind. */
  openBets?: number;
  onTab?: (tab: Tab) => void;
}) {
  const n = copy.nav;
  const items: {
    key: NavKey;
    label: string;
    href: string;
    Icon: () => React.ReactNode;
    tab?: Tab;
  }[] = [
    { key: "home", label: n.home, href: "/covered/home", Icon: HomeIcon },
    ...(league
      ? [
          {
            key: "games" as const,
            label: n.games,
            href: `/covered/l/${league}`,
            Icon: GamesIcon,
            tab: "games" as const,
          },
          {
            key: "standings" as const,
            label: n.standings,
            href: `/covered/l/${league}?tab=standings`,
            Icon: TrophyIcon,
            tab: "standings" as const,
          },
        ]
      : []),
    {
      key: "bets",
      label: n.myBets,
      href: "/covered/bets",
      Icon: SlipIcon,
      tab: "bets",
    },
  ];
  const adminItems: typeof items = admin
    ? [
        {
          key: "admin",
          label: n.admin,
          href: "/covered/admin",
          Icon: WrenchIcon,
        },
        {
          key: "report",
          label: n.report,
          href: "/covered/admin/report",
          Icon: ReportIcon,
        },
      ]
    : [];

  const cell = (item: (typeof items)[number]) => {
    const on = active === item.key;
    const className = `cv-tab ${on ? "text-[var(--cv-gold)]" : "text-[var(--cv-dim)] hover:text-[var(--cv-text)]"}`;
    const inner = (
      <>
        {on && <span aria-hidden="true" className="absolute inset-x-3 top-0 h-[3px] bg-[var(--cv-gold)]" />}
        <item.Icon />
        <span className="leading-none">{item.label}</span>
        {item.key === "bets" && openBets > 0 && (
          <span className="cv-num absolute top-2 left-[calc(50%+6px)] grid h-4 min-w-4 place-items-center rounded-full bg-[var(--cv-loss-solid)] px-1 text-[0.625rem] font-bold text-white">
            {openBets}
          </span>
        )}
      </>
    );
    if (onTab && item.tab) {
      return (
        <button key={item.key} data-tour={`nav-${item.key}`} type="button" onClick={() => onTab(item.tab!)} aria-current={on ? "page" : undefined} className={className}>
          {inner}
        </button>
      );
    }
    return (
      <Link key={item.key} data-tour={`nav-${item.key}`} href={item.href} aria-current={on ? "page" : undefined} className={className}>
        {inner}
      </Link>
    );
  };

  return (
    <nav
      className="cv-appnav fixed inset-x-0 bottom-0 z-40 border-t border-[var(--cv-line)] bg-[var(--cv-felt-deep)] pb-[env(safe-area-inset-bottom)]"
      aria-label={n.label}
    >
      <div className={`mx-auto flex ${admin ? "max-w-xl" : "max-w-md"}`}>
        {items.map(cell)}
        {adminItems.length > 0 && (
          <>
            <span aria-hidden="true" className="my-3 w-px shrink-0 bg-[var(--cv-line)]" />
            <span className="sr-only">{n.adminOnly}</span>
            {adminItems.map(cell)}
          </>
        )}
      </div>
    </nav>
  );
}

const icon = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function HomeIcon() {
  return (
    <svg {...icon}>
      <path d="M4 11l8-7 8 7M6 9.5V20h4.5v-5.5h3V20H18V9.5" />
    </svg>
  );
}

function GamesIcon() {
  return (
    <svg {...icon}>
      <ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-35 12 12)" />
      <path d="M9.5 14.5l5-5M10.5 11.5l2 2M12 10l2 2" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg {...icon}>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
    </svg>
  );
}

function SlipIcon() {
  return (
    <svg {...icon}>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6" />
    </svg>
  );
}

/** Admin: the tool for fixing what the feed got wrong. */
function WrenchIcon() {
  return (
    <svg {...icon}>
      <path d="M14.5 4.5a4.5 4.5 0 0 0-4.2 6.1L4 16.9 7.1 20l6.3-6.3a4.5 4.5 0 0 0 6.1-4.2l-2.8 2.8-2.9-.6-.6-2.9 2.8-2.8a4.5 4.5 0 0 0-1.5-.5z" />
    </svg>
  );
}

/** Report: a ledger's bars. */
function ReportIcon() {
  return (
    <svg {...icon}>
      <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
    </svg>
  );
}
