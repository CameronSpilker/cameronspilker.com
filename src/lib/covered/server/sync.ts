/**
 * Keeps the games table in step with ESPN and settles bets on final games.
 * Server only.
 *
 * There is no always-on worker. Pages call `freshen`, which runs a sync at most
 * once a minute per slate (whoever loads a page first after a minute pays a
 * few hundred milliseconds), and a daily cron calls `syncSlate` as a backstop.
 */
import { readScoreboard } from "../espn.ts";
import { grade, payout } from "../lines.ts";
import { findSlate } from "../slates.ts";
import type { BetResult, Game, Side } from "../types.ts";
import { db } from "./db.ts";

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
  const res = await fetch(slate.feed, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`ESPN answered ${res.status}`);
  const games = readScoreboard(await res.json(), slate.key, slate.keep);
  for (const g of games) await upsertGame(g);
  const settled = await settleFinished(slate.key);
  return { games: games.length, settled };
}

async function upsertGame(g: Game): Promise<void> {
  const sql = db();
  await sql`
    insert into covered.games (id, slate, kickoff, round, venue, network, home, away, home_line, state, home_score, away_score)
    values (${g.id}, ${g.slate}, ${g.kickoff}, ${g.round}, ${g.venue}, ${g.network},
            ${g.home ? sql.json(g.home) : null}, ${g.away ? sql.json(g.away) : null},
            ${g.homeLine}, ${g.state}, ${g.homeScore}, ${g.awayScore})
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

type OpenBet = { id: string; league_id: string; user_id: string; side: Side; line: number; stake: number; state: string; home_score: number | null; away_score: number | null };

/**
 * Pays out every open bet on a game that is final or called off. Each bet is
 * its own transaction and only moves from open once, so running this twice,
 * or from two requests at once, never pays anyone twice.
 */
export async function settleFinished(slate: string): Promise<number> {
  const sql = db();
  const open = await sql<OpenBet[]>`
    select b.id, b.league_id, b.user_id, b.side, b.line, b.stake, g.state, g.home_score, g.away_score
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
