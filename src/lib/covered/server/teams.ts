import { readTeams, type TeamOption } from "../espn.ts";

/** Every college football team ESPN lists, for the favourite team picker. Cached for a day. */
export async function teamOptions(): Promise<TeamOption[]> {
  try {
    const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams?limit=1000", {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    return readTeams(await res.json());
  } catch {
    return [];
  }
}
