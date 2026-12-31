-- Covered: spread betting with friends, in play chips. See CLAUDE.md.
--
-- Like the gift list, it stores things on purpose: friends in a league have to
-- see the same balances. It lives in its own schema, which Supabase does not
-- expose to its browser API, and every table also has row level security on
-- with no policies, so the only way in is the site's own server, which checks
-- league membership on every read.
--
-- Apply as postgres in the covered Supabase project (its SQL editor will do).
-- Safe to run twice.

create extension if not exists pgcrypto;

create schema if not exists covered;
revoke all on schema covered from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema covered from anon, authenticated';
  end if;
end $$;

create table if not exists covered.users (
  id              uuid primary key default gen_random_uuid(),
  -- Google's stable id for the account. Email can change; this does not.
  google_sub      text not null unique,
  email           text not null,
  -- From Google at first sign in, then the person's to change.
  display_name    text not null check (char_length(display_name) between 1 and 40),
  -- Null until the person picks one on their profile.
  username        text unique check (username ~ '^[a-z0-9_]{3,20}$'),
  fav_team_id     text,
  fav_team_name   text,
  fav_team_logo   text,
  fav_team_color  text,
  -- A 256 pixel square, resized in the browser before upload.
  avatar          bytea check (octet_length(avatar) <= 200000),
  avatar_type     text check (avatar_type in ('image/jpeg', 'image/webp', 'image/png')),
  avatar_at       timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists covered.sessions (
  -- SHA-256 of the cookie. The token itself only lives in the browser.
  token_hash  text primary key,
  user_id     uuid not null references covered.users (id) on delete cascade,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists sessions_user on covered.sessions (user_id);

create table if not exists covered.leagues (
  id              uuid primary key default gen_random_uuid(),
  -- The league's address, /covered/l/<code>.
  code            text not null unique,
  -- The invite link, /covered/join/<invite_code>. Separate, so a league page
  -- seen over someone's shoulder is not a way in.
  invite_code     text not null unique,
  name            text not null check (char_length(name) between 2 and 40),
  slate           text not null,
  starting_chips  integer not null check (starting_chips in (1000, 5000, 10000)),
  created_by      uuid not null references covered.users (id),
  created_at      timestamptz not null default now()
);
-- Chips added to every player since the league began, per player. Someone who
-- joins later starts with these too, so everyone has been given the same.
alter table covered.leagues add column if not exists added_chips integer not null default 0 check (added_chips >= 0);
-- Leagues once allowed a rebuy. Adding chips to everyone replaced it, and
-- nothing reads this now.
alter table covered.leagues add column if not exists rebuys_on boolean not null default false;
-- When the person finished or skipped the first sign in tour. Null until then.
alter table covered.users add column if not exists toured_at timestamptz;

create table if not exists covered.members (
  league_id  uuid not null references covered.leagues (id) on delete cascade,
  user_id    uuid not null references covered.users (id) on delete cascade,
  -- Chips not on a bet. Changed only inside a transaction that locks this row.
  balance    integer not null check (balance >= 0),
  -- From when a league could allow one rebuy. Kept as history.
  rebuys     integer not null default 0 check (rebuys between 0 and 1),
  joined_at  timestamptz not null default now(),
  primary key (league_id, user_id)
);
-- When the member last opened this league's home or league page. The catch up
-- shows what settled after it; null until their first visit after this landed.
alter table covered.members add column if not exists seen_at timestamptz;

create index if not exists members_user on covered.members (user_id);

create table if not exists covered.games (
  -- ESPN's event id.
  id            text primary key,
  slate         text not null,
  kickoff       timestamptz not null,
  round         text not null,
  venue         text,
  network       text,
  -- A team, as JSON: id, short, name, abbr, logo, color, rank. Null for TBD.
  home          jsonb,
  away          jsonb,
  -- From the home side: -1.5 means home is favoured by 1.5.
  home_line     numeric(5, 1),
  state         text not null check (state in ('pre', 'in', 'post', 'void')),
  home_score    integer,
  away_score    integer,
  -- Set when an admin typed the line or the result in. The feed then leaves
  -- that part alone.
  line_manual   boolean not null default false,
  result_manual boolean not null default false,
  updated_at    timestamptz not null default now()
);
create index if not exists games_slate on covered.games (slate, kickoff);

create table if not exists covered.bets (
  id          uuid primary key default gen_random_uuid(),
  league_id   uuid not null references covered.leagues (id) on delete cascade,
  user_id     uuid not null references covered.users (id) on delete cascade,
  game_id     text not null references covered.games (id),
  side        text not null check (side in ('home', 'away')),
  -- The line from this bet's side, frozen when it was placed.
  line        numeric(5, 1) not null,
  stake       integer not null check (stake >= 1),
  status      text not null default 'open' check (status in ('open', 'won', 'lost', 'push', 'void')),
  -- Chips paid back at settlement: twice the stake for a win, the stake for a
  -- push or a void, nothing for a loss.
  paid        integer check (paid >= 0),
  placed_at   timestamptz not null default now(),
  settled_at  timestamptz
);
create index if not exists bets_league_user on covered.bets (league_id, user_id);
create index if not exists bets_open_game on covered.bets (game_id) where status = 'open';

create table if not exists covered.sync_state (
  slate   text primary key,
  ran_at  timestamptz not null default 'epoch'
);

-- Every chip that moves, one row each, never changed or deleted. A member's
-- balance is always the sum of their rows here, so this is the record to
-- report from and to check balances against (covered.ledger_check, below).
--   join      the starting chips, when someone makes or joins a league
--   rebuy     a rebuy, from when leagues could allow one
--   added     chips added to every player at once, from league settings
--   stake     chips put on a bet (negative)
--   take_back a bet taken back before kickoff (its stake returned)
--   payout    a bet settled: twice the stake, the stake, or 0 for a loss
-- A taken back bet is deleted from covered.bets, so bet_id has no foreign key
-- and detail keeps what the bet was.
create table if not exists covered.ledger (
  id             bigint generated always as identity primary key,
  league_id      uuid not null references covered.leagues (id) on delete cascade,
  user_id        uuid not null references covered.users (id) on delete cascade,
  kind           text not null check (kind in ('join', 'rebuy', 'added', 'stake', 'take_back', 'payout')),
  -- Signed: what this row did to the balance.
  amount         integer not null,
  -- The balance just after. Null only on rows backfilled from older data.
  balance_after  integer,
  bet_id         uuid,
  game_id        text,
  -- side, line and stake for a bet; result and final score for a payout.
  detail         jsonb not null default '{}',
  at             timestamptz not null default now()
);
-- A ledger made before 'added' existed gets the wider check.
alter table covered.ledger drop constraint if exists ledger_kind_check;
alter table covered.ledger add constraint ledger_kind_check
  check (kind in ('join', 'rebuy', 'added', 'stake', 'take_back', 'payout'));
create index if not exists ledger_member on covered.ledger (league_id, user_id, at);
create index if not exists ledger_bet on covered.ledger (bet_id) where bet_id is not null;

-- Who changed a game by hand on /covered/admin, and what it was before.
create table if not exists covered.admin_log (
  id        bigint generated always as identity primary key,
  user_id   uuid references covered.users (id) on delete set null,
  email     text not null,
  game_id   text not null,
  action    text not null check (action in ('set_line', 'clear_line', 'set_result', 'void', 'clear_result')),
  before    jsonb not null,
  after     jsonb not null,
  at        timestamptz not null default now()
);
create index if not exists admin_log_game on covered.admin_log (game_id, at);

-- Rows from before the ledger existed, written once. Bets taken back before
-- then were deleted and cannot be recovered; they netted to zero anyway.
insert into covered.ledger (league_id, user_id, kind, amount, at, detail)
select m.league_id, m.user_id, 'join', l.starting_chips, m.joined_at, '{"backfilled": true}'
from covered.members m join covered.leagues l on l.id = m.league_id
where not exists (select 1 from covered.ledger x where x.league_id = m.league_id and x.user_id = m.user_id and x.kind = 'join');

-- When a rebuy happened was never kept, so these carry the backfill's time.
insert into covered.ledger (league_id, user_id, kind, amount, detail)
select m.league_id, m.user_id, 'rebuy', l.starting_chips, '{"backfilled": true, "time_unknown": true}'
from covered.members m join covered.leagues l on l.id = m.league_id
where m.rebuys > 0
  and not exists (select 1 from covered.ledger x where x.league_id = m.league_id and x.user_id = m.user_id and x.kind = 'rebuy');

insert into covered.ledger (league_id, user_id, kind, amount, bet_id, game_id, at, detail)
select b.league_id, b.user_id, 'stake', -b.stake, b.id, b.game_id, b.placed_at,
       jsonb_build_object('side', b.side, 'line', b.line, 'stake', b.stake, 'backfilled', true)
from covered.bets b
where not exists (select 1 from covered.ledger x where x.bet_id = b.id and x.kind = 'stake');

insert into covered.ledger (league_id, user_id, kind, amount, bet_id, game_id, at, detail)
select b.league_id, b.user_id, 'payout', b.paid, b.id, b.game_id, b.settled_at,
       jsonb_build_object('result', b.status, 'stake', b.stake, 'backfilled', true)
from covered.bets b
where b.status <> 'open' and b.paid is not null and b.settled_at is not null
  and not exists (select 1 from covered.ledger x where x.bet_id = b.id and x.kind = 'payout');

-- One row per member whose balance does not match their ledger. Should be
-- empty: select * from covered.ledger_check;
create or replace view covered.ledger_check as
select m.league_id, m.user_id, m.balance, coalesce(sum(x.amount), 0)::int as ledger_total
from covered.members m
left join covered.ledger x on x.league_id = m.league_id and x.user_id = m.user_id
group by m.league_id, m.user_id, m.balance
having m.balance <> coalesce(sum(x.amount), 0);

alter table covered.users enable row level security;
alter table covered.sessions enable row level security;
alter table covered.leagues enable row level security;
alter table covered.members enable row level security;
alter table covered.games enable row level security;
alter table covered.bets enable row level security;
alter table covered.sync_state enable row level security;
alter table covered.ledger enable row level security;
alter table covered.admin_log enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema covered from anon, authenticated';
  end if;
end $$;

-- The site connects as its own role, covered_app, not as postgres. Covered
-- has its own Supabase project, apart from the gift list, and this role is
-- the only login the site uses there. It bypasses row level security and has
-- plain table rights in this schema and nothing else. Create it once, with a
-- password, before running this file:
--   create role covered_app login bypassrls password '...';
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'covered_app') then
    execute 'grant usage on schema covered to covered_app';
    execute 'grant select, insert, update, delete on all tables in schema covered to covered_app';
    execute 'alter default privileges in schema covered grant select, insert, update, delete on tables to covered_app';
    -- The two records are append only, even for the site.
    execute 'revoke update, delete on covered.ledger, covered.admin_log from covered_app';
    execute 'revoke insert, update, delete on covered.ledger_check from covered_app';
    execute 'grant select on covered.ledger_check to covered_app';
  end if;
end $$;
