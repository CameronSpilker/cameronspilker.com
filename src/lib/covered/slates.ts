/**
 * A slate is the set of games a league bets on: one season of one competition.
 * Each league picks one when it is made, and a new season is a new slate
 * rather than a reset of an old one.
 *
 * Short slates (a playoff) read the whole slate in one call and show every
 * game. Long ones (a regular season) read ESPN one day at a time, near today,
 * and the board shows only the days around now.
 */
import { dayLabel, nflPlayoffRound, roundName, tournamentRound } from "./espn.ts";

/** What a slate looks at to decide whether an ESPN event is one of its games. */
export type FeedEvent = {
  /** The note ESPN puts on a game: "AFC Wild Card Playoffs", "Big 12 Tournament - Final". Often empty. */
  headline: string;
  /** 2 for the regular season, 3 for the postseason. */
  seasonType: number | null;
  week: number | null;
  kickoff: string;
};

export type Slate = {
  key: string;
  label: string;
  /** A line under the label when it leaves out something worth knowing. */
  note?: string;
  short: string;
  /** Which sport, so lifetime stats can be split by it. A key from SPORTS. */
  sport: string;
  /** First and last game days, in Eastern time. A league can be made for it until the last. */
  from: string;
  to: string;
  /** One scoreboard call for the whole slate, for short slates. */
  feed?: string;
  /** Or ESPN's scoreboard for one Eastern day, given as YYYYMMDD, for long slates. */
  daily?: (day: string) => string;
  keep: (e: FeedEvent) => boolean;
  round: (e: FeedEvent) => string;
  /**
   * Which of this site's logo sets the teams come from. ESPN ids overlap
   * between college and the NFL (NFL 2 is Buffalo, college 2 is Auburn), so
   * each set has its own folder and a slate names the one it uses.
   */
  logos: "college" | "nfl";
  /** Days behind and ahead of now that the board shows. Omitted: the whole slate. */
  window?: { back: number; ahead: number };
  /** Keep a game only once it has a line. For slates where most games never get one. */
  linesOnly?: boolean;
};

const ESPN = "https://site.api.espn.com/apis/site/v2/sports";

export const SLATES: Slate[] = [
  {
    key: "cfp-2026",
    label: "College Football Playoff 2026",
    short: "CFP 2026",
    sport: "cfb",
    from: "2026-12-18",
    to: "2027-01-25",
    feed: `${ESPN}/football/college-football/scoreboard?seasontype=3&dates=2026&limit=300`,
    keep: (e) => e.headline.includes("College Football Playoff"),
    round: (e) => roundName(e.headline),
    logos: "college",
  },
  {
    key: "nfl-2026",
    label: "NFL 2026 regular season",
    short: "NFL 2026",
    sport: "nfl",
    from: "2026-09-10",
    to: "2027-01-10",
    daily: (day) => `${ESPN}/football/nfl/scoreboard?dates=${day}`,
    keep: (e) => e.seasonType === 2,
    round: (e) => (e.week ? `Week ${e.week}` : dayLabel(e.kickoff)),
    logos: "nfl",
    window: { back: 7, ahead: 8 },
  },
  {
    key: "nfl-playoffs-2026",
    label: "NFL Playoffs 2026",
    note: "Wild Card weekend through Super Bowl LXI",
    short: "NFL Playoffs 2026",
    sport: "nfl",
    from: "2027-01-16",
    to: "2027-02-14",
    daily: (day) => `${ESPN}/football/nfl/scoreboard?dates=${day}`,
    keep: (e) => e.seasonType === 3 && !/pro bowl/i.test(e.headline),
    round: (e) => nflPlayoffRound(e.headline),
    logos: "nfl",
  },
  {
    key: "cbb-2027",
    label: "College basketball 2026-27",
    note: "Men's Division I, conference tournaments included",
    short: "CBB 2026-27",
    sport: "cbb",
    from: "2026-11-02",
    to: "2027-03-14",
    daily: (day) => `${ESPN}/basketball/mens-college-basketball/scoreboard?dates=${day}&groups=50&limit=400`,
    keep: (e) => e.seasonType === 2,
    round: (e) => {
      const event = e.headline.replace(/\s+-\s+/g, " ");
      return event ? `${dayLabel(e.kickoff)} · ${event}` : dayLabel(e.kickoff);
    },
    logos: "college",
    window: { back: 2, ahead: 3 },
    linesOnly: true,
  },
  {
    key: "ncaa-2027",
    label: "NCAA Tournament 2027",
    note: "Men's, First Four through the title game",
    short: "NCAA 2027",
    sport: "cbb",
    from: "2027-03-16",
    to: "2027-04-05",
    daily: (day) => `${ESPN}/basketball/mens-college-basketball/scoreboard?dates=${day}&groups=50&limit=400`,
    keep: (e) => e.seasonType === 3 && e.headline.startsWith("NCAA Men's Basketball Championship"),
    round: (e) => tournamentRound(e.headline),
    logos: "college",
  },
];

/** Sports a slate can be, keyed for filters. Add one when a slate needs it. */
export const SPORTS: Record<string, string> = {
  cfb: "College football",
  nfl: "NFL",
  cbb: "College basketball",
};

export const DEFAULT_SLATE = SLATES[0].key;

export function findSlate(key: string): Slate | null {
  return SLATES.find((s) => s.key === key) ?? null;
}

/* Days ------------------------------------------------------------------- */

const DAY_MS = 86_400_000;

/** The Eastern calendar day of a moment, as YYYY-MM-DD. ESPN files games by it. */
export function easternDay(at: number): string {
  return new Date(at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Slates a league can still be made for: not over yet, soonest first. */
export function openSlates(now: number): Slate[] {
  const today = easternDay(now);
  return SLATES.filter((s) => s.to >= today).sort((a, b) => a.from.localeCompare(b.from));
}

/**
 * The Eastern days a sync reads for a daily slate, as ESPN's YYYYMMDD: from
 * yesterday (so a late final lands) to a week ahead, or the board's window,
 * kept inside the slate's dates. `behind` adds the days of earlier games still
 * not final, so a night nobody loaded a page still gets settled. `ahead` of 0
 * reads only yesterday and today, for the quick syncs between full ones.
 */
export function syncDays(slate: Slate, now: number, behind: string[] = [], ahead = slate.window?.ahead ?? 7): string[] {
  const today = easternDay(now);
  const days = new Set<string>();
  for (let d = addDays(today, -1); d <= addDays(today, ahead); d = addDays(d, 1)) days.add(d);
  for (const d of behind.slice(-7)) days.add(d);
  return [...days]
    .filter((d) => d >= slate.from && d <= slate.to)
    .sort()
    .map((d) => d.replaceAll("-", ""));
}

/** Whether the board shows a game now: live, or within the slate's window. */
export function onBoard(slate: Slate | null, kickoff: string, state: string, now: number): boolean {
  if (!slate?.window || state === "in") return true;
  const at = Date.parse(kickoff);
  return at >= now - slate.window.back * DAY_MS && at <= now + slate.window.ahead * DAY_MS;
}
