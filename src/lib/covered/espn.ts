/**
 * Reads ESPN's public scoreboard into Covered's games.
 *
 * The feed is free and needs no key, but it is undocumented and could change
 * shape. Everything here is defensive: a field that is missing or odd gives a
 * null, never a throw, and an admin can type a line or a final score in by
 * hand when the feed is wrong.
 */
import type { Game, GameState, Team } from "./types.ts";
import type { FeedEvent, Slate } from "./slates.ts";
import { localLogo } from "./logos.ts";
import { nflLogo } from "./logos-nfl.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.trim().replace("−", "-"));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function readTeam(c: Json, logos: Slate["logos"]): Team | null {
  const t = c?.team;
  const id = str(t?.id);
  // Bracket slots not yet filled come through as id -1 or -2, named TBD.
  if (!id || id.startsWith("-") || t?.abbreviation === "TBD") return null;
  const rank = num(c?.curatedRank?.current);
  return {
    id,
    short: str(t.shortDisplayName) ?? str(t.location) ?? str(t.abbreviation) ?? "TBD",
    name: str(t.displayName) ?? str(t.shortDisplayName) ?? "TBD",
    abbr: str(t.abbreviation) ?? "",
    // This site's own copy from the slate's set first, so a logo never waits
    // on ESPN's image host; ESPN's only for a team the set does not have yet.
    logo: (logos === "nfl" ? nflLogo(id) : localLogo(id)) ?? str(t.logo) ?? str(t.logos?.[0]?.href),
    color: /^[0-9a-f]{6}$/i.test(t.color ?? "") ? t.color.toLowerCase() : null,
    // ESPN ranks unranked teams 99.
    rank: rank && rank >= 1 && rank <= 25 ? rank : null,
  };
}

/**
 * The line from the home side. The spread market's home line first, since it
 * says which side it belongs to; then the summary text ("BYU -1.5"), matched
 * to a team by its abbreviation.
 */
export function readHomeLine(odds: Json, homeAbbr: string, awayAbbr: string): number | null {
  if (!odds) return null;
  const market = num(odds?.pointSpread?.home?.close?.line);
  if (market !== null) return market;
  const details = str(odds?.details);
  if (!details) return null;
  if (/^(even|pk|pick)/i.test(details)) return 0;
  const m = /^(.+?)\s+([+-]?\d+(?:\.\d+)?)$/.exec(details);
  if (!m) return null;
  const line = Number(m[2]);
  if (m[1] === homeAbbr) return line;
  if (m[1] === awayAbbr) return -line;
  return null;
}

function readState(status: Json): GameState {
  const name = String(status?.type?.name ?? "");
  if (/CANCEL|FORFEIT/.test(name)) return "void";
  const state = status?.type?.state;
  if (state === "post") return status?.type?.completed ? "post" : "pre";
  if (state === "in") return "in";
  return "pre";
}

/** The parts of a slate the reader needs. */
export type SlateReader = Pick<Slate, "key" | "keep" | "round" | "logos">;

export function readEvent(event: Json, slate: SlateReader): Game | null {
  const comp = event?.competitions?.[0];
  if (!comp) return null;
  const id = str(event.id);
  const kickoff = str(event.date) ?? str(comp.date);
  if (!id || !kickoff || Number.isNaN(Date.parse(kickoff))) return null;
  const info: FeedEvent = {
    headline: str(comp.notes?.[0]?.headline) ?? "",
    seasonType: num(event.season?.type),
    week: num(event.week?.number),
    kickoff: new Date(kickoff).toISOString(),
  };
  if (!slate.keep(info)) return null;

  const homeC = comp.competitors?.find((c: Json) => c?.homeAway === "home");
  const awayC = comp.competitors?.find((c: Json) => c?.homeAway === "away");
  const home = readTeam(homeC, slate.logos);
  const away = readTeam(awayC, slate.logos);
  const state = readState(comp.status ?? event.status);
  const scored = state === "in" || state === "post";

  return {
    id,
    slate: slate.key,
    kickoff: info.kickoff,
    round: slate.round(info),
    venue: str(comp.venue?.fullName),
    network: str(comp.broadcasts?.[0]?.names?.[0]),
    home,
    away,
    homeLine: home && away ? readHomeLine(comp.odds?.[0], home.abbr, away.abbr) : null,
    state,
    homeScore: scored ? num(homeC?.score) : null,
    awayScore: scored ? num(awayC?.score) : null,
  };
}

export function readScoreboard(json: Json, slate: SlateReader): Game[] {
  const events: Json[] = Array.isArray(json?.events) ? json.events : [];
  return events.map((e) => readEvent(e, slate)).filter((g): g is Game => g !== null);
}

/**
 * "College Football Playoff Quarterfinal at the Vrbo Fiesta Bowl" to
 * "Quarterfinal · Fiesta Bowl". Sponsors come off; the bowl stays.
 */
export function roundName(headline: string): string {
  const h = headline.replace(/^College Football Playoff\s*/i, "");
  const round = /first round/i.test(h)
    ? "First Round"
    : /quarterfinal/i.test(h)
      ? "Quarterfinal"
      : /semifinal/i.test(h)
        ? "Semifinal"
        : /championship/i.test(h)
          ? "National Championship"
          : h || headline;
  const bowl = /(Fiesta|Cotton|Peach|Rose|Orange|Sugar) Bowl/i.exec(h)?.[0];
  return bowl ? `${round} · ${bowl}` : round;
}

/** "Tue, Dec 15", the Eastern day of a kickoff. Long slates group their board by it. */
export function dayLabel(kickoff: string): string {
  return new Date(kickoff).toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" });
}

/** "AFC Wild Card Playoffs" to "Wild Card · AFC"; "Super Bowl LXI" stays whole. */
export function nflPlayoffRound(headline: string): string {
  if (/super bowl/i.test(headline)) return headline.trim() || "Super Bowl";
  const conf = /\b(AFC|NFC)\b/.exec(headline)?.[1];
  const round = /wild card/i.test(headline)
    ? "Wild Card"
    : /divisional/i.test(headline)
      ? "Divisional Round"
      : /championship/i.test(headline)
        ? "Conference Championships"
        : headline || "Playoffs";
  return conf ? `${round} · ${conf}` : round;
}

/**
 * "NCAA Men's Basketball Championship - East Region - 1st Round" to
 * "First Round · East". The Final Four and the final have no region.
 */
export function tournamentRound(headline: string): string {
  const rounds: [RegExp, string][] = [
    [/first four/i, "First Four"],
    [/1st round/i, "First Round"],
    [/2nd round/i, "Second Round"],
    [/sweet 16/i, "Sweet 16"],
    [/elite 8/i, "Elite Eight"],
    [/final four/i, "Final Four"],
    [/national championship/i, "National Championship"],
  ];
  const round = rounds.find(([re]) => re.test(headline))?.[1] ?? (headline.replace(/^NCAA Men's Basketball Championship\s*-?\s*/i, "") || "Tournament");
  const region = /(\w+) Region/i.exec(headline)?.[1];
  return region ? `${round} · ${region}` : round;
}

/** Teams for the favourite team picker, from ESPN's team list. */
export type TeamOption = { id: string; name: string; logo: string | null; color: string | null };

export function readTeams(json: Json): TeamOption[] {
  const list: Json[] = json?.sports?.[0]?.leagues?.[0]?.teams ?? [];
  return list
    .map((x) => x?.team)
    .filter((t) => t && str(t.id) && t.isActive !== false && str(t.displayName))
    .map((t) => ({
      id: String(t.id),
      name: String(t.displayName),
      logo: localLogo(String(t.id)) ?? str(t.logos?.[0]?.href),
      color: /^[0-9a-f]{6}$/i.test(t.color ?? "") ? String(t.color).toLowerCase() : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
