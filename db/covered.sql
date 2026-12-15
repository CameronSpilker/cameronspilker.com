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

create table if not exists covered.members (
  league_id  uuid not null references covered.leagues (id) on delete cascade,
  user_id    uuid not null references covered.users (id) on delete cascade,
  -- Chips not on a bet. Changed only inside a transaction that locks this row.
  balance    integer not null check (balance >= 0),
  rebuys     integer not null default 0 check (rebuys between 0 and 1),
  joined_at  timestamptz not null default now(),
  primary key (league_id, user_id)
);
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

alter table covered.users enable row level security;
alter table covered.sessions enable row level security;
alter table covered.leagues enable row level security;
alter table covered.members enable row level security;
alter table covered.games enable row level security;
alter table covered.bets enable row level security;
alter table covered.sync_state enable row level security;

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
  end if;
end $$;
