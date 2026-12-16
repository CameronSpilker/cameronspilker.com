"use client";

import { useEffect, useState } from "react";
import { AppNav, type Tab } from "./AppNav";
import { TOUR_TAB } from "./Tour";

export type { Tab };

/**
 * On a phone, a league is three screens behind the bottom bar: the games, the
 * standings, your bets. The bar is the same one every page has (`AppNav`);
 * here its Games, Standings and My bets switch tabs in place. From the lg
 * breakpoint up all three show at once, games beside a sidebar, and the same
 * buttons scroll to each.
 *
 * Opening a league also makes it "your league", so Games and Standings on
 * every other page come back here.
 */
export function LeagueTabs({
  league,
  admin,
  games,
  standings,
  bets,
  openBets,
  initial = "games",
}: {
  league: string;
  admin: boolean;
  games: React.ReactNode;
  standings: React.ReactNode;
  bets: React.ReactNode;
  /** A count on the Bets tab, so an open bet is never out of mind. */
  openBets: number;
  initial?: Tab;
}) {
  const [tab, setTab] = useState<Tab>(initial);
  const pane = (name: Tab) => (tab === name ? "block" : "hidden lg:block");

  // The tour moves between tabs to show each one.
  useEffect(() => {
    const onTour = (e: Event) => setTab((e as CustomEvent<Tab>).detail);
    window.addEventListener(TOUR_TAB, onTour);
    return () => window.removeEventListener(TOUR_TAB, onTour);
  }, []);

  useEffect(() => {
    document.cookie = `cv_league=${encodeURIComponent(league)}; path=/covered; max-age=31536000; samesite=lax`;
  }, [league]);

  const pick = (name: Tab) => {
    setTab(name);
    // So a refresh, or the back button from a player's page, lands on the same tab.
    const url = new URL(window.location.href);
    url.search = name === "games" ? "" : `?tab=${name}`;
    window.history.replaceState(null, "", url);
    if (window.matchMedia("(min-width: 1024px)").matches) {
      document.getElementById(`cv-pane-${name}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0 });
    }
  };

  return (
    <>
      <div className="lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <div id="cv-pane-games" className={`min-w-0 scroll-mt-20 ${pane("games")}`}>
          {games}
        </div>
        <aside className="min-w-0 space-y-6">
          <div id="cv-pane-standings" className={`scroll-mt-20 ${pane("standings")}`}>
            {standings}
          </div>
          <div id="cv-pane-bets" className={`scroll-mt-20 ${pane("bets")}`}>
            {bets}
          </div>
        </aside>
      </div>
      <AppNav league={league} admin={admin} active={tab} openBets={openBets} onTab={pick} />
    </>
  );
}
