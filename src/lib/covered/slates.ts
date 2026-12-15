/**
 * A slate is the set of games a league bets on. Each league picks one when it
 * is made, and a new season is a new slate rather than a reset.
 *
 * The first is the 2026 College Football Playoff: 11 games from the first
 * round on December 18 to the title game on January 25.
 */
export type Slate = {
  key: string;
  label: string;
  short: string;
  /** Which sport, so lifetime stats can be split by it. A key from SPORTS. */
  sport: string;
  /** ESPN's public scoreboard, which carries the DraftKings line with each game. */
  feed: string;
  /** Keeps only this slate's games out of everything the feed returns. */
  keep: (headline: string) => boolean;
};

export const SLATES: Slate[] = [
  {
    key: "cfp-2026",
    label: "College Football Playoff 2026",
    short: "CFP 2026",
    sport: "cfb",
    feed: "https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?seasontype=3&dates=2026&limit=300",
    keep: (headline) => headline.includes("College Football Playoff"),
  },
];

/** Sports a slate can be, keyed for filters. Add one when a slate needs it. */
export const SPORTS: Record<string, string> = {
  cfb: "College football",
};

export const DEFAULT_SLATE = SLATES[0].key;

export function findSlate(key: string): Slate | null {
  return SLATES.find((s) => s.key === key) ?? null;
}
