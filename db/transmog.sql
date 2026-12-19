-- Transmog: a copy of WoW Forever's game data, so the planner asks Blizzard
-- once per thing rather than once per visitor. See CLAUDE.md.
--
-- Nothing here is about a person: only items, item icons and search results,
-- the same for everyone. Characters are never stored. It lives in its own
-- schema, which Supabase does not expose to its browser API, with row level
-- security on and no policies, so only the site's server reads it.
--
-- The site runs these itself on first use (SCHEMA in
-- src/lib/transmog/server/store.ts, kept in step), so a new database needs
-- nothing by hand. Safe to run twice.

create schema if not exists transmog;
revoke all on schema transmog from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema transmog from anon, authenticated';
  end if;
end $$;

-- Icon images, byte for byte. An icon's URL never changes what it shows, so a
-- row is never refreshed.
create table if not exists transmog.icons (
  url       text primary key check (char_length(url) <= 300),
  type      text not null check (type in ('image/jpeg', 'image/png')),
  bytes     bytea not null check (octet_length(bytes) <= 200000),
  saved_at  timestamptz not null default now()
);

-- Blizzard's answers, read through: an item's details, an item's icon URL, a
-- page of search results. `kind` says which; `key` is the item id or the
-- search's parameters. Rows past their age are asked for again, and kept as
-- they were if Blizzard does not answer.
create table if not exists transmog.data (
  region    text not null check (region in ('us', 'eu')),
  kind      text not null check (kind in ('item', 'icon', 'search')),
  key       text not null check (char_length(key) <= 400),
  body      jsonb not null,
  saved_at  timestamptz not null default now(),
  primary key (region, kind, key)
);

alter table transmog.icons enable row level security;
alter table transmog.data enable row level security;
