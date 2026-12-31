/**
 * The admin report, read from covered.ledger and covered.admin_log. Server
 * only, and only for admins: callers check that before calling.
 *
 * Dates filter on Eastern days, the same days the slates use. The league
 * filter narrows everything; the kind filter narrows only the list of
 * entries, since the totals already split by kind.
 */
import type postgres from "postgres";
import type { LedgerKind, ReportFilter } from "../report.ts";
import { db } from "./db.ts";

const TZ = "America/New_York";

/** `and ...` conditions on a ledger alias and its league alias. */
function conditions(sql: postgres.Sql, f: ReportFilter, opts: { at: "x.at" | "a.at"; league?: boolean; kind?: boolean }) {
  const at = opts.at === "a.at" ? sql`a.at` : sql`x.at`;
  return sql`
    ${opts.league !== false && f.league ? sql`and l.code = ${f.league}` : sql``}
    ${f.from ? sql`and ${at} >= (${f.from}::date)::timestamp at time zone ${TZ}` : sql``}
    ${f.to ? sql`and ${at} < ((${f.to}::date) + 1)::timestamp at time zone ${TZ}` : sql``}
    ${opts.kind && f.kind ? sql`and x.kind = ${f.kind}` : sql``}`;
}

export type KindTotal = { kind: LedgerKind; n: number; total: number };
export type Outcome = { result: string; n: number; staked: number; paid: number };

/** Per kind: how many entries and what they came to. */
export async function kindTotals(f: ReportFilter): Promise<KindTotal[]> {
  const sql = db();
  return sql<KindTotal[]>`
    select x.kind, count(*)::int as n, coalesce(sum(x.amount), 0)::int as total
    from covered.ledger x join covered.leagues l on l.id = x.league_id
    where true ${conditions(sql, f, { at: "x.at" })}
    group by x.kind`;
}

/** Settled bets by result, from their payout entries. */
export async function outcomes(f: ReportFilter): Promise<Outcome[]> {
  const sql = db();
  return sql<Outcome[]>`
    select x.detail->>'result' as result, count(*)::int as n,
           coalesce(sum((x.detail->>'stake')::int), 0)::int as staked, coalesce(sum(x.amount), 0)::int as paid
    from covered.ledger x join covered.leagues l on l.id = x.league_id
    where x.kind = 'payout' ${conditions(sql, f, { at: "x.at" })}
    group by 1
    order by array_position(array['won', 'lost', 'push', 'void'], x.detail->>'result')`;
}

/** Chips on bets not yet settled, now, whatever the dates. */
export async function inPlayNow(f: ReportFilter): Promise<{ bets: number; chips: number }> {
  const sql = db();
  const rows = await sql<{ bets: number; chips: number }[]>`
    select count(*)::int as bets, coalesce(sum(b.stake), 0)::int as chips
    from covered.bets b join covered.leagues l on l.id = b.league_id
    where b.status = 'open' ${f.league ? sql`and l.code = ${f.league}` : sql``}`;
  return rows[0];
}

/** Money columns shared by the league and player tables, over ledger rows `x`. */
function moneyColumns(sql: postgres.Sql) {
  return sql`
    coalesce(sum(x.amount) filter (where x.kind in ('join', 'rebuy', 'added')), 0)::int as issued,
    count(*) filter (where x.kind = 'stake')::int as bets,
    coalesce(-sum(x.amount) filter (where x.kind = 'stake'), 0)::int as wagered,
    coalesce(sum(x.amount) filter (where x.kind = 'take_back'), 0)::int as taken_back,
    coalesce(sum(x.amount) filter (where x.kind = 'payout'), 0)::int as paid,
    coalesce(sum(x.amount - (x.detail->>'stake')::int) filter (where x.kind = 'payout'), 0)::int as net,
    count(*) filter (where x.kind = 'payout' and x.detail->>'result' = 'won')::int as won,
    count(*) filter (where x.kind = 'payout' and x.detail->>'result' = 'lost')::int as lost,
    count(*) filter (where x.kind = 'payout' and x.detail->>'result' in ('push', 'void'))::int as pushed`;
}

type Money = { issued: number; bets: number; wagered: number; takenBack: number; paid: number; net: number; won: number; lost: number; pushed: number };

export type LeagueReport = Money & {
  code: string;
  name: string;
  slate: string;
  startingChips: number;
  members: number;
  balances: number;
  inPlay: number;
};

export async function leagueReport(f: ReportFilter): Promise<LeagueReport[]> {
  const sql = db();
  const rows = await sql<(Omit<LeagueReport, "takenBack" | "startingChips" | "inPlay"> & { taken_back: number; starting_chips: number; in_play: number })[]>`
    select l.code, l.name, l.slate, l.starting_chips,
           (select count(*) from covered.members m where m.league_id = l.id)::int as members,
           (select coalesce(sum(m.balance), 0) from covered.members m where m.league_id = l.id)::int as balances,
           (select coalesce(sum(b.stake), 0) from covered.bets b where b.league_id = l.id and b.status = 'open')::int as in_play,
           ${moneyColumns(sql)}
    from covered.leagues l
    left join covered.ledger x on x.league_id = l.id ${conditions(sql, f, { at: "x.at", league: false })}
    where true ${f.league ? sql`and l.code = ${f.league}` : sql``}
    group by l.id
    order by l.created_at desc`;
  return rows.map(({ taken_back, starting_chips, in_play, ...r }) => ({ ...r, takenBack: taken_back, startingChips: starting_chips, inPlay: in_play }));
}

export type PlayerReport = Money & {
  leagueCode: string;
  leagueName: string;
  name: string;
  username: string | null;
  balance: number;
  inPlay: number;
  rebuys: number;
};

export async function playerReport(f: ReportFilter): Promise<PlayerReport[]> {
  const sql = db();
  const rows = await sql<
    (Omit<PlayerReport, "takenBack" | "leagueCode" | "leagueName" | "inPlay"> & {
      taken_back: number;
      league_code: string;
      league_name: string;
      in_play: number;
    })[]
  >`
    select l.code as league_code, l.name as league_name, u.display_name as name, u.username,
           m.balance, m.rebuys,
           (select coalesce(sum(b.stake), 0) from covered.bets b
            where b.league_id = m.league_id and b.user_id = m.user_id and b.status = 'open')::int as in_play,
           ${moneyColumns(sql)}
    from covered.members m
    join covered.leagues l on l.id = m.league_id
    join covered.users u on u.id = m.user_id
    left join covered.ledger x on x.league_id = m.league_id and x.user_id = m.user_id ${conditions(sql, f, { at: "x.at", league: false })}
    where true ${f.league ? sql`and l.code = ${f.league}` : sql``}
    group by l.id, u.id, m.league_id, m.user_id, m.balance, m.rebuys
    order by l.created_at desc, net desc, u.display_name`;
  return rows.map(({ taken_back, league_code, league_name, in_play, ...r }) => ({
    ...r,
    takenBack: taken_back,
    leagueCode: league_code,
    leagueName: league_name,
    inPlay: in_play,
  }));
}

export type LedgerEntry = {
  id: string;
  at: Date;
  leagueCode: string;
  leagueName: string;
  name: string;
  username: string | null;
  kind: LedgerKind;
  amount: number;
  balanceAfter: number | null;
  betId: string | null;
  gameId: string | null;
  matchup: string | null;
  away: string | null;
  home: string | null;
  detail: Record<string, unknown>;
};

/** Ledger entries, newest first. */
export async function ledgerEntries(f: ReportFilter, limit: number): Promise<LedgerEntry[]> {
  const sql = db();
  const rows = await sql<
    {
      id: string;
      at: Date;
      league_code: string;
      league_name: string;
      name: string;
      username: string | null;
      kind: LedgerKind;
      amount: number;
      balance_after: number | null;
      bet_id: string | null;
      game_id: string | null;
      away: string | null;
      home: string | null;
      detail: Record<string, unknown>;
    }[]
  >`
    select x.id::text, x.at, l.code as league_code, l.name as league_name, u.display_name as name, u.username,
           x.kind, x.amount, x.balance_after, x.bet_id, x.game_id,
           coalesce(g.away->>'abbr', g.away->>'short') as away, coalesce(g.home->>'abbr', g.home->>'short') as home, x.detail
    from covered.ledger x
    join covered.leagues l on l.id = x.league_id
    join covered.users u on u.id = x.user_id
    left join covered.games g on g.id = x.game_id
    where true ${conditions(sql, f, { at: "x.at", kind: true })}
    order by x.at desc, x.id desc
    limit ${limit}`;
  return rows.map((r) => ({
    id: r.id,
    at: r.at,
    leagueCode: r.league_code,
    leagueName: r.league_name,
    name: r.name,
    username: r.username,
    kind: r.kind,
    amount: r.amount,
    balanceAfter: r.balance_after,
    betId: r.bet_id,
    gameId: r.game_id,
    matchup: r.away && r.home ? `${r.away} at ${r.home}` : null,
    away: r.away,
    home: r.home,
    detail: typeof r.detail === "string" ? JSON.parse(r.detail) : r.detail,
  }));
}

export type AdminEntry = { at: Date; email: string; action: string; gameId: string; matchup: string | null; home: string | null; before: Record<string, unknown>; after: Record<string, unknown> };

/** Hand made changes to games, newest first. Not narrowed by league: a game belongs to a slate. */
export async function adminEntries(f: ReportFilter, limit: number): Promise<AdminEntry[]> {
  const sql = db();
  const rows = await sql<(Omit<AdminEntry, "gameId" | "matchup" | "home"> & { game_id: string; away: string | null; home: string | null })[]>`
    select a.at, a.email, a.action, a.game_id, a.before, a.after,
           coalesce(g.away->>'abbr', g.away->>'short') as away, coalesce(g.home->>'abbr', g.home->>'short') as home
    from covered.admin_log a left join covered.games g on g.id = a.game_id
    where true ${conditions(sql, f, { at: "a.at", league: false })}
    order by a.at desc limit ${limit}`;
  return rows.map(({ game_id, away, home, ...r }) => ({ ...r, gameId: game_id, home, matchup: away && home ? `${away} at ${home}` : null }));
}

export type Mismatch = { leagueName: string; name: string; balance: number; ledgerTotal: number };

/** Members whose balance is not the sum of their ledger. Should be none. */
export async function mismatches(): Promise<Mismatch[]> {
  const rows = await db()<{ league_name: string; name: string; balance: number; ledger_total: number }[]>`
    select l.name as league_name, u.display_name as name, c.balance, c.ledger_total
    from covered.ledger_check c
    join covered.leagues l on l.id = c.league_id
    join covered.users u on u.id = c.user_id`;
  return rows.map((r) => ({ leagueName: r.league_name, name: r.name, balance: r.balance, ledgerTotal: r.ledger_total }));
}

/** Every league, for the filter. */
export async function leagueOptions(): Promise<{ code: string; name: string }[]> {
  return db()<{ code: string; name: string }[]>`select code, name from covered.leagues order by created_at desc`;
}
