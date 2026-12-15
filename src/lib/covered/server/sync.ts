/**
 * Keeps the games table in step with ESPN and settles bets on final games.
 * Server only.
 *
 * There is no always-on worker. Pages call `freshen`, which runs a sync at most
 * once a minute per slate (whoever loads a page first after a minute pays a
 * few hundred milliseconds), and a daily cron calls `syncSlate` as a backstop.
 *
 * A short slate is one call for every game. A long one reads only the days
 * around today, plus the days of earlier games that are still not final, so a
 * season of college basketball costs a handful of calls, not thousands.
 */
import { readScoreboard } from "../espn.ts";
import { grade, payout } from "../lines.ts";
import { easternDay, findSlate, SLATES, syncDays, type Slate } from "../slates.ts";
import type { BetResult, Game, Side } from "../types.ts";
import { db } from "./db.ts";
import { record } from "./ledger.ts";

const MIN_GAP_SECONDS = 60;

export async function freshen(slate: string): Promise<void> {
  const sql = db();
  await sql`insert into covered.sync_state (slate) values (${slate}) on conflict do nothing`;
  const claimed = await sql`
    update covered.sync_state set ran_at = now()
    where slate = ${slate} and ran_at < now() - make_interval(secs => ${MIN_GAP_SECONDS})
    returning slate`;
  if (!claimed.length) return;
  try {
    await syncSlate(slate);
  } catch (error) {
    // A feed outage must not take the pages down with it. Bets still settle
    // on the next good sync.
    console.error("covered: sync failed", error);
  }
}

export async function syncSlate(slateKey: string): Promise<{ games: number; settled: number }> {
  const slate = findSlate(slateKey);
  if (!slate) throw new Error(`unknown slate ${slateKey}`);
  const urls = slate.feed ? (isCurrent(slate) ? [slate.feed] : []) : syncDays(slate, Date.now(), await unfinishedDays(slate.key)).map(slate.daily!);
  const pages = await Promise.all(
    urls.map(async (url) => {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`ESPN answered ${res.status}`);
      return readScoreboard(await res.json(), slate);
    }),
  );
  // A game can show on two days' pages; the last read wins.
  const games = [...new Map(pages.flat().map((g) => [g.id, g])).values()];
  await upsertGames(games, slate.linesOnly ?? false);
  const settled = await settleFinished(slate.key);
  return { games: games.length, settled };
}

/** Every slate in one go, for the cron and the admin button. */
export async function syncAll(): Promise<{ games: number; settled: number }> {
  let games = 0;
  let settled = 0;
  for (const slate of SLATES) {
    const r = await syncSlate(slate.key);
    games += r.games;
    settled += r.settled;
  }
  return { games, settled };
}

/** A whole slate feed is worth reading from a month before it starts to a few days after. */
function isCurrent(slate: Slate, now = Date.now()): boolean {
  const today = easternDay(now);
  return today >= easternDay(Date.parse(`${slate.from}T12:00:00Z`) - 30 * 86_400_000) && today <= easternDay(Date.parse(`${slate.to}T12:00:00Z`) + 3 * 86_400_000);
}

/** Eastern days of games that have started but are not final, oldest first. */
async function unfinishedDays(slate: string): Promise<string[]> {
  const rows = await db()<{ day: string }[]>`
    select distinct to_char(kickoff at time zone 'America/New_York', 'YYYY-MM-DD') as day
    from covered.games
    where slate = ${slate} and state in ('pre', 'in') and kickoff < now() - interval '3 hours'
    order by day`;
  return rows.map((r) => r.day);
}

/**
 * Writes a batch of games in one statement. With `linesOnly`, a game the
 * table does not have yet is added only once it has a line.
 */
async function upsertGames(games: Game[], linesOnly: boolean): Promise<void> {
  if (!games.length) return;
  const sql = db();
  const rows = games.map((g) => ({
    id: g.id,
    slate: g.slate,
    kickoff: g.kickoff,
    round: g.round,
    venue: g.venue,
    network: g.network,
    home: g.home,
    away: g.away,
    home_line: g.homeLine,
    state: g.state,
    home_score: g.homeScore,
    away_score: g.awayScore,
  }));
  await sql`
    insert into covered.games (id, slate, kickoff, round, venue, network, home, away, home_line, state, home_score, away_score)
    select s.id, s.slate, s.kickoff, s.round, s.venue, s.network, s.home, s.away, s.home_line, s.state, s.home_score, s.away_score
    from jsonb_to_recordset(${sql.json(rows)}) as s(
      id text, slate text, kickoff timestamptz, round text, venue text, network text, home jsonb, away jsonb,
      home_line numeric, state text, home_score integer, away_score integer)
    where not ${linesOnly}::boolean or s.home_line is not null or exists (select 1 from covered.games g where g.id = s.id)
    on conflict (id) do update set
      kickoff    = excluded.kickoff,
      round      = excluded.round,
      venue      = excluded.venue,
      network    = excluded.network,
      home       = excluded.home,
      away       = excluded.away,
      -- Books often pull a line at kickoff. Before kickoff a missing line means
      -- no betting; after it, keep the last one for the record.
      home_line  = case when covered.games.line_manual then covered.games.home_line
                        when excluded.state = 'pre' then excluded.home_line
                        else coalesce(excluded.home_line, covered.games.home_line) end,
      state      = case when covered.games.result_manual then covered.games.state else excluded.state end,
      home_score = case when covered.games.result_manual then covered.games.home_score else excluded.home_score end,
      away_score = case when covered.games.result_manual then covered.games.away_score else excluded.away_score end,
      updated_at = now()`;
}

type OpenBet = { id: string; league_id: string; game_id: string; user_id: string; side: Side; line: number; stake: number; state: string; home_score: number | null; away_score: number | null };

/**
 * Pays out every open bet on a game that is final or called off. Each bet is
 * its own transaction and only moves from open once, so running this twice,
 * or from two requests at once, never pays anyone twice.
 */
export async function settleFinished(slate: string): Promise<number> {
  const sql = db();
  const open = await sql<OpenBet[]>`
    select b.id, b.league_id, b.game_id, b.user_id, b.side, b.line, b.stake, g.state, g.home_score, g.away_score
    from covered.bets b join covered.games g on g.id = b.game_id
    where b.status = 'open' and g.slate = ${slate}
      and (g.state = 'void' or (g.state = 'post' and g.home_score is not null and g.away_score is not null))`;
  let settled = 0;
  for (const bet of open) {
    const result: BetResult = bet.state === "void" ? "void" : grade(bet.side, Number(bet.line), bet.home_score!, bet.away_score!);
    const paid = payout(bet.stake, result);
    const done = await sql.begin(async (tx) => {
      const moved = await tx`
        update covered.bets set status = ${result}, paid = ${paid}, settled_at = now()
        where id = ${bet.id} and status = 'open' returning id`;
      if (!moved.length) return false;
      if (paid > 0) {
        await tx`update covered.members set balance = balance + ${paid}
                 where league_id = ${bet.league_id} and user_id = ${bet.user_id}`;
      }
      // A loss gets a row too, at 0, so the record holds every result.
      await record(tx, {
        leagueId: bet.league_id,
        userId: bet.user_id,
        kind: "payout",
        amount: paid,
        betId: bet.id,
        gameId: bet.game_id,
        detail: { result, stake: bet.stake, side: bet.side, line: Number(bet.line), homeScore: bet.home_score, awayScore: bet.away_score },
      });
      return true;
    });
    if (done) settled++;
  }
  return settled;
}

/** The time a page was rendered, read once and handed to the board. */
export function renderTime(): number {
  return Date.now();
}
