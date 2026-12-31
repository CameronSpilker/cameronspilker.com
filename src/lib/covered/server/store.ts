/**
 * Every read and write Covered makes, apart from sign in and sync. Server only.
 *
 * Nothing here trusts its caller about membership: each league read takes the
 * signed in user's id and returns nothing unless they belong.
 */
import type postgres from "postgres";
import { randomCode } from "../../gifts/ids.ts";
import { MAX_ADDED_TOTAL } from "../rules.ts";
import { sideLine } from "../lines.ts";
import { findSlate } from "../slates.ts";
import { localLogo } from "../logos.ts";
import type { BetStatus, Game, GameState, Side, Team } from "../types.ts";
import { db } from "./db.ts";
import { logAdmin, record, type AdminAction } from "./ledger.ts";

export class CoveredError extends Error {
  constructor(
    public code:
      | "not_found"
      | "closed"
      | "no_line"
      | "line_moved"
      | "too_big"
      | "too_many_added"
      | "username_taken"
      | "already_member",
    public detail?: unknown,
  ) {
    super(code);
  }
}

/* Users ------------------------------------------------------------------ */

export async function findUserIdByGoogle(sub: string): Promise<string | null> {
  const rows = await db()<{ id: string }[]>`select id from covered.users where google_sub = ${sub}`;
  return rows[0]?.id ?? null;
}

export async function createUser(sub: string, email: string, name: string): Promise<string> {
  const rows = await db()<{ id: string }[]>`
    insert into covered.users (google_sub, email, display_name) values (${sub}, ${email}, ${name})
    on conflict (google_sub) do update set email = excluded.email
    returning id`;
  return rows[0].id;
}

export async function touchEmail(id: string, email: string): Promise<void> {
  await db()`update covered.users set email = ${email} where id = ${id} and email <> ${email}`;
}

export type ProfileInput = {
  displayName: string;
  username: string;
  favTeam: { id: string; name: string; logo: string | null; color: string | null } | null;
};

/** The first sign in tour is done (finished or skipped). The first time is kept. */
export async function markToured(userId: string): Promise<void> {
  await db()`update covered.users set toured_at = coalesce(toured_at, now()) where id = ${userId}`;
}

export async function saveProfile(userId: string, p: ProfileInput): Promise<void> {
  try {
    await db()`
      update covered.users set
        display_name = ${p.displayName},
        username = ${p.username},
        fav_team_id = ${p.favTeam?.id ?? null},
        fav_team_name = ${p.favTeam?.name ?? null},
        fav_team_logo = ${p.favTeam?.logo ?? null},
        fav_team_color = ${p.favTeam?.color ?? null}
      where id = ${userId}`;
  } catch (error) {
    if ((error as { code?: string }).code === "23505") throw new CoveredError("username_taken");
    throw error;
  }
}

export async function saveAvatar(userId: string, bytes: Buffer, type: string): Promise<void> {
  await db()`update covered.users set avatar = ${bytes}, avatar_type = ${type}, avatar_at = now() where id = ${userId}`;
}

/** A picture, for someone who is the owner or shares a league with them. */
export async function readAvatar(viewerId: string, userId: string): Promise<{ bytes: Buffer; type: string } | null> {
  const rows = await db()<{ avatar: Buffer | null; avatar_type: string | null }[]>`
    select u.avatar, u.avatar_type from covered.users u
    where u.id = ${userId} and (
      u.id = ${viewerId} or exists (
        select 1 from covered.members a join covered.members b on a.league_id = b.league_id
        where a.user_id = ${viewerId} and b.user_id = u.id))`;
  const r = rows[0];
  return r?.avatar && r.avatar_type ? { bytes: r.avatar, type: r.avatar_type } : null;
}

/* Leagues ---------------------------------------------------------------- */

export type League = {
  id: string;
  code: string;
  inviteCode: string;
  name: string;
  slate: string;
  startingChips: number;
  /** Chips added to every player since the league began, per player. */
  addedChips: number;
  /** What each player has been given: the starting chips and any added since. Someone new joins on this. */
  chipsEach: number;
  createdBy: string;
};

type LeagueRow = {
  id: string;
  code: string;
  invite_code: string;
  name: string;
  slate: string;
  starting_chips: number;
  added_chips: number;
  created_by: string;
};

const toLeague = (r: LeagueRow): League => ({
  id: r.id,
  code: r.code,
  inviteCode: r.invite_code,
  name: r.name,
  slate: r.slate,
  startingChips: r.starting_chips,
  addedChips: r.added_chips,
  chipsEach: r.starting_chips + r.added_chips,
  createdBy: r.created_by,
});

export async function createLeague(userId: string, name: string, slate: string, startingChips: number): Promise<string> {
  const sql = db();
  return sql.begin(async (tx) => {
    const rows = await tx<{ id: string; code: string }[]>`
      insert into covered.leagues (code, invite_code, name, slate, starting_chips, created_by)
      values (${randomCode(8)}, ${randomCode(12)}, ${name}, ${slate}, ${startingChips}, ${userId})
      returning id, code`;
    await tx`insert into covered.members (league_id, user_id, balance) values (${rows[0].id}, ${userId}, ${startingChips})`;
    await record(tx, { leagueId: rows[0].id, userId, kind: "join", amount: startingChips });
    return rows[0].code;
  });
}

/** A league by its page code, only for a member. */
export async function leagueForMember(code: string, userId: string): Promise<League | null> {
  const rows = await db()<LeagueRow[]>`
    select l.id, l.code, l.invite_code, l.name, l.slate, l.starting_chips, l.added_chips, l.created_by
    from covered.leagues l join covered.members m on m.league_id = l.id
    where l.code = ${code} and m.user_id = ${userId}`;
  return rows[0] ? toLeague(rows[0]) : null;
}

/**
 * The league the app means by "your league": the one you opened last, if you
 * still belong to it, or else the first you joined. Null when you are in none.
 */
export async function currentLeagueCode(userId: string, preferred: string | undefined): Promise<string | null> {
  const rows = await db()<{ code: string }[]>`
    select l.code from covered.members m join covered.leagues l on l.id = m.league_id
    where m.user_id = ${userId}
    order by (l.code = ${preferred ?? ""}) desc, m.joined_at
    limit 1`;
  return rows[0]?.code ?? null;
}

/** Who may change a league's settings: the person who started it, or a Covered admin. */
export function canManage(league: Pick<League, "createdBy">, user: { id: string }, admin: boolean): boolean {
  return admin || league.createdBy === user.id;
}

/** Starting chips and the slate stay as the league began. */
export async function renameLeague(leagueId: string, name: string): Promise<void> {
  await db()`update covered.leagues set name = ${name} where id = ${leagueId}`;
}

/**
 * Adds the same chips to every player, with a ledger row each. The league row
 * is changed first and stays locked, and joining waits on that lock, so
 * someone joining at the same moment gets these chips exactly once.
 */
export async function addChips(leagueId: string, byUserId: string, amount: number): Promise<void> {
  await db().begin(async (tx) => {
    const raised = await tx`
      update covered.leagues set added_chips = added_chips + ${amount}
      where id = ${leagueId} and added_chips + ${amount} <= ${MAX_ADDED_TOTAL} returning 1`;
    if (!raised.length) throw new CoveredError("too_many_added");
    const people = await tx<{ user_id: string }[]>`
      update covered.members set balance = balance + ${amount} where league_id = ${leagueId} returning user_id`;
    for (const p of people) await record(tx, { leagueId, userId: p.user_id, kind: "added", amount, detail: { by: byUserId } });
  });
}

export async function leagueByInvite(inviteCode: string): Promise<(League & { members: number }) | null> {
  const rows = await db()<(LeagueRow & { members: number })[]>`
    select l.id, l.code, l.invite_code, l.name, l.slate, l.starting_chips, l.added_chips, l.created_by,
           (select count(*)::int from covered.members m where m.league_id = l.id) as members
    from covered.leagues l where l.invite_code = ${inviteCode}`;
  return rows[0] ? { ...toLeague(rows[0]), members: rows[0].members } : null;
}

export async function isMember(leagueId: string, userId: string): Promise<boolean> {
  const rows = await db()`select 1 from covered.members where league_id = ${leagueId} and user_id = ${userId}`;
  return rows.length > 0;
}

export async function joinLeague(inviteCode: string, userId: string): Promise<string> {
  const league = await leagueByInvite(inviteCode);
  if (!league) throw new CoveredError("not_found");
  await db().begin(async (tx) => {
    // Read under a lock, so chips being added to everyone right now are either in this or still to come.
    const [{ each }] = await tx<{ each: number }[]>`
      select starting_chips + added_chips as each from covered.leagues where id = ${league.id} for share`;
    const added = await tx`
      insert into covered.members (league_id, user_id, balance) values (${league.id}, ${userId}, ${each})
      on conflict do nothing returning 1`;
    // Following the invite link again is not a second join.
    if (added.length) await record(tx, { leagueId: league.id, userId, kind: "join", amount: each });
  });
  return league.code;
}

/**
 * Moves a member's last visit to now and returns the one before, which is
 * what the catch up counts from. A failure (the column not added yet, say)
 * returns null, which only means no catch up: it never stops a page loading.
 */
export async function markSeen(leagueId: string, userId: string): Promise<string | null> {
  try {
    const rows = await db()<{ was: Date | null }[]>`
      with old as (select seen_at from covered.members where league_id = ${leagueId} and user_id = ${userId})
      update covered.members set seen_at = now()
      where league_id = ${leagueId} and user_id = ${userId}
      returning (select seen_at from old) as was`;
    return rows[0]?.was ? rows[0].was.toISOString() : null;
  } catch (e) {
    console.error("covered: could not mark a visit", e);
    return null;
  }
}

export type MyLeague = { code: string; name: string; slate: string; startingChips: number; balance: number; inPlay: number; profit: number; members: number };

export async function myLeagues(userId: string): Promise<MyLeague[]> {
  return db()<MyLeague[]>`
    select l.code, l.name, l.slate, l.starting_chips as "startingChips", m.balance,
      coalesce((select sum(stake)::int from covered.bets b where b.league_id = l.id and b.user_id = ${userId} and b.status = 'open'), 0) as "inPlay",
      coalesce((select sum(paid - stake)::int from covered.bets b where b.league_id = l.id and b.user_id = ${userId} and b.status <> 'open'), 0) as profit,
      (select count(*)::int from covered.members x where x.league_id = l.id) as members
    from covered.members m join covered.leagues l on l.id = m.league_id
    where m.user_id = ${userId}
    order by m.joined_at`;
}

/* Members and standings -------------------------------------------------- */

export type MemberRow = {
  userId: string;
  displayName: string;
  username: string | null;
  avatarAt: string | null;
  favTeamName: string | null;
  favTeamLogo: string | null;
  favTeamColor: string | null;
  balance: number;
  /** 1 for someone who bought back in when leagues could allow it. */
  rebuys: number;
  inPlay: number;
  profit: number;
  bets: number;
  wins: number;
  losses: number;
};

export async function members(leagueId: string): Promise<MemberRow[]> {
  const rows = await db()<(Omit<MemberRow, "avatarAt"> & { avatarAt: Date | null; favTeamId: string | null })[]>`
    select u.id as "userId", u.display_name as "displayName", u.username, u.avatar_at as "avatarAt",
      u.fav_team_name as "favTeamName", u.fav_team_logo as "favTeamLogo", u.fav_team_id as "favTeamId", u.fav_team_color as "favTeamColor",
      m.balance, m.rebuys,
      coalesce(sum(b.stake) filter (where b.status = 'open'), 0)::int as "inPlay",
      coalesce(sum(b.paid - b.stake) filter (where b.status <> 'open'), 0)::int as profit,
      count(b.id)::int as bets,
      count(b.id) filter (where b.status = 'won')::int as wins,
      count(b.id) filter (where b.status = 'lost')::int as losses
    from covered.members m
    join covered.users u on u.id = m.user_id
    left join covered.bets b on b.league_id = m.league_id and b.user_id = m.user_id
    where m.league_id = ${leagueId}
    group by u.id, m.balance, m.rebuys, m.joined_at
    order by m.joined_at`;
  return rows.map(({ favTeamId, ...r }) => ({
    ...r,
    avatarAt: r.avatarAt ? r.avatarAt.toISOString() : null,
    // A team saved before logos were served from this site still gets the local copy.
    favTeamLogo: localLogo(favTeamId) ?? r.favTeamLogo,
  }));
}

/* Games ------------------------------------------------------------------ */

type GameRow = {
  id: string;
  slate: string;
  kickoff: Date;
  round: string;
  venue: string | null;
  network: string | null;
  home: Team | null;
  away: Team | null;
  home_line: number | null;
  state: GameState;
  home_score: number | null;
  away_score: number | null;
  line_manual: boolean;
  result_manual: boolean;
};

export type GameView = Game & { lineManual: boolean; resultManual: boolean };

const toGame = (r: GameRow): GameView => ({
  id: r.id,
  slate: r.slate,
  kickoff: r.kickoff.toISOString(),
  round: r.round,
  venue: r.venue,
  network: r.network,
  home: r.home,
  away: r.away,
  homeLine: r.home_line === null ? null : Number(r.home_line),
  state: r.state,
  homeScore: r.home_score,
  awayScore: r.away_score,
  lineManual: r.line_manual,
  resultManual: r.result_manual,
});

/**
 * A slate's games. A long slate gives only the days around now (see
 * `onBoard`), plus, with a league, every game it has a bet on, so old bets
 * still find their game.
 */
export async function games(slate: string, leagueId?: string): Promise<GameView[]> {
  const sql = db();
  const window = findSlate(slate)?.window;
  const rows = window
    ? await sql<GameRow[]>`
        select * from covered.games
        where slate = ${slate} and (
          state = 'in'
          or (kickoff >= now() - make_interval(days => ${window.back + 1}) and kickoff <= now() + make_interval(days => ${window.ahead + 1}))
          or id in (select game_id from covered.bets where league_id = ${leagueId ?? null}::uuid))
        order by kickoff, id`
    : await sql<GameRow[]>`select * from covered.games where slate = ${slate} order by kickoff, id`;
  return rows.map(toGame);
}

/** Open for bets: both teams known, a line posted, not yet kicked off. */
export function isOpen(g: Game, now = Date.now()): boolean {
  return g.state === "pre" && g.home !== null && g.away !== null && g.homeLine !== null && Date.parse(g.kickoff) > now;
}

/* Bets ------------------------------------------------------------------- */

export type BetView = {
  id: string;
  userId: string;
  gameId: string;
  side: Side;
  line: number;
  stake: number;
  status: BetStatus;
  paid: number | null;
  placedAt: string;
  settledAt: string | null;
};

type BetRow = { id: string; user_id: string; game_id: string; side: Side; line: number; stake: number; status: BetStatus; paid: number | null; placed_at: Date; settled_at: Date | null };

const toBet = (r: BetRow): BetView => ({
  id: r.id,
  userId: r.user_id,
  gameId: r.game_id,
  side: r.side,
  line: Number(r.line),
  stake: r.stake,
  status: r.status,
  paid: r.paid,
  placedAt: r.placed_at.toISOString(),
  settledAt: r.settled_at ? r.settled_at.toISOString() : null,
});

/**
 * Bets in a league a viewer may see: all of their own, and everyone else's
 * once the game has kicked off, so nobody can copy a pick before it locks.
 */
export async function visibleBets(leagueId: string, viewerId: string): Promise<BetView[]> {
  const rows = await db()<BetRow[]>`
    select b.id, b.user_id, b.game_id, b.side, b.line, b.stake, b.status, b.paid, b.placed_at, b.settled_at
    from covered.bets b join covered.games g on g.id = b.game_id
    where b.league_id = ${leagueId}
      and (b.user_id = ${viewerId} or g.kickoff <= now() or g.state <> 'pre')
    order by b.placed_at`;
  return rows.map(toBet);
}

/** One of your bets anywhere, with its league and game, for lifetime stats. */
export type MyBet = BetView & { leagueCode: string; leagueName: string; slate: string; startingChips: number; game: GameView };

/**
 * Every bet the signed in player has made, in every league they are in,
 * newest first. Only their own bets, so nothing here is hidden from them.
 */
export async function myBets(userId: string): Promise<MyBet[]> {
  const rows = await db()<(GameRow & { bet_id: string; side: Side; line: number; stake: number; status: BetStatus; paid: number | null; placed_at: Date; settled_at: Date | null; league_code: string; league_name: string; starting_chips: number })[]>`
    select g.*, b.id as bet_id, b.side, b.line, b.stake, b.status, b.paid, b.placed_at, b.settled_at,
      l.code as league_code, l.name as league_name, l.starting_chips
    from covered.bets b
      join covered.leagues l on l.id = b.league_id
      join covered.members m on m.league_id = l.id and m.user_id = b.user_id
      join covered.games g on g.id = b.game_id
    where b.user_id = ${userId}
    order by g.kickoff desc, b.placed_at desc`;
  return rows.map((r) => ({
    ...toBet({ ...r, id: r.bet_id, user_id: userId, game_id: r.id }),
    leagueCode: r.league_code,
    leagueName: r.league_name,
    slate: r.slate,
    startingChips: r.starting_chips,
    game: toGame(r),
  }));
}

/**
 * How many bets each game has in a league, with no names or sides. The board
 * shows this before kickoff, when the picks themselves stay hidden.
 */
export async function ticketCounts(leagueId: string): Promise<Map<string, number>> {
  const rows = await db()<{ game_id: string; n: number }[]>`
    select game_id, count(*)::int as n from covered.bets
    where league_id = ${leagueId} and status <> 'void'
    group by game_id`;
  return new Map(rows.map((r) => [r.game_id, r.n]));
}

export async function placeBet(input: {
  leagueId: string;
  userId: string;
  gameId: string;
  side: Side;
  /** The line the person saw on the slip. */
  line: number;
  stake: number;
}): Promise<{ balance: number }> {
  return db().begin(async (tx) => {
    const m = await tx<{ balance: number }[]>`
      select balance from covered.members
      where league_id = ${input.leagueId} and user_id = ${input.userId} for update`;
    if (!m[0]) throw new CoveredError("not_found");
    const g = await tx<GameRow[]>`
      select g.* from covered.games g join covered.leagues l on l.slate = g.slate
      where g.id = ${input.gameId} and l.id = ${input.leagueId}`;
    if (!g[0]) throw new CoveredError("not_found");
    const game = toGame(g[0]);
    if (!isOpen(game)) throw new CoveredError(game.homeLine === null ? "no_line" : "closed");
    const line = sideLine(game.homeLine!, input.side);
    if (line !== input.line) throw new CoveredError("line_moved", line);
    if (input.stake > m[0].balance) throw new CoveredError("too_big");
    const bet = await tx<{ id: string }[]>`
      insert into covered.bets (league_id, user_id, game_id, side, line, stake)
      values (${input.leagueId}, ${input.userId}, ${input.gameId}, ${input.side}, ${line}, ${input.stake})
      returning id`;
    const after = await tx<{ balance: number }[]>`
      update covered.members set balance = balance - ${input.stake}
      where league_id = ${input.leagueId} and user_id = ${input.userId} returning balance`;
    await record(tx, {
      leagueId: input.leagueId,
      userId: input.userId,
      kind: "stake",
      amount: -input.stake,
      betId: bet[0].id,
      gameId: input.gameId,
      detail: { side: input.side, line, stake: input.stake },
    });
    return { balance: after[0].balance };
  });
}

/** Takes a bet back, for its owner, while its game has not kicked off. */
export async function cancelBet(leagueId: string, userId: string, betId: string): Promise<void> {
  await db().begin(async (tx) => {
    await tx`select 1 from covered.members where league_id = ${leagueId} and user_id = ${userId} for update`;
    const rows = await tx<{ stake: number; game_id: string; side: Side; line: number; placed_at: Date }[]>`
      delete from covered.bets b using covered.games g
      where b.id = ${betId} and b.league_id = ${leagueId} and b.user_id = ${userId} and b.status = 'open'
        and g.id = b.game_id and g.state = 'pre' and g.kickoff > now()
      returning b.stake, b.game_id, b.side, b.line, b.placed_at`;
    const bet = rows[0];
    if (!bet) throw new CoveredError("closed");
    await tx`update covered.members set balance = balance + ${bet.stake}
             where league_id = ${leagueId} and user_id = ${userId}`;
    // The bet row is gone, so the ledger keeps what it was.
    await record(tx, {
      leagueId,
      userId,
      kind: "take_back",
      amount: bet.stake,
      betId,
      gameId: bet.game_id,
      detail: { side: bet.side, line: Number(bet.line), stake: bet.stake, placedAt: bet.placed_at.toISOString() },
    });
  });
}

/* Admin ------------------------------------------------------------------ */

/** The admin making a change by hand, for covered.admin_log. */
export type Admin = { id: string; email: string };

type GameSnapshot = { home_line: number | null; line_manual: boolean; state: GameState; home_score: number | null; away_score: number | null; result_manual: boolean };

async function changeGame(admin: Admin, gameId: string, action: AdminAction, change: (tx: postgres.TransactionSql) => Promise<unknown>): Promise<void> {
  await db().begin(async (tx) => {
    const snap = () => tx<GameSnapshot[]>`
      select home_line, line_manual, state, home_score, away_score, result_manual
      from covered.games where id = ${gameId} for update`;
    const before = await snap();
    if (!before[0]) return;
    await change(tx);
    const after = await snap();
    await logAdmin(tx, { userId: admin.id, email: admin.email, gameId, action, before: before[0], after: after[0] });
  });
}

export async function setManualLine(admin: Admin, gameId: string, homeLine: number | null): Promise<void> {
  if (homeLine === null)
    await changeGame(admin, gameId, "clear_line", (tx) => tx`update covered.games set line_manual = false where id = ${gameId}`);
  else
    await changeGame(admin, gameId, "set_line", (tx) => tx`update covered.games set home_line = ${homeLine}, line_manual = true where id = ${gameId}`);
}

export async function setManualResult(admin: Admin, gameId: string, result: { home: number; away: number } | "void" | null): Promise<void> {
  if (result === null)
    await changeGame(admin, gameId, "clear_result", (tx) => tx`update covered.games set result_manual = false where id = ${gameId}`);
  else if (result === "void")
    await changeGame(admin, gameId, "void", (tx) => tx`update covered.games set state = 'void', result_manual = true where id = ${gameId}`);
  else
    await changeGame(
      admin,
      gameId,
      "set_result",
      (tx) => tx`update covered.games set state = 'post', home_score = ${result.home}, away_score = ${result.away}, result_manual = true
                 where id = ${gameId}`,
    );
}
