/**
 * The planner's copy of Blizzard's game data, in Postgres (`db/transmog.sql`).
 * Server only. Everything goes through Blizzard once and is served from here
 * after that, so visitors do not spend the API's hourly allowance.
 *
 * It is a convenience, never a requirement: without TRANSMOG_DATABASE_URL, or
 * if the database fails, every read misses and every write is skipped, and the
 * planner asks Blizzard as before. Writes happen after the response is sent.
 *
 * The first use on each server creates the tables if they are missing (the
 * same statements as `db/transmog.sql`), so a new empty database needs no
 * setup by hand.
 */
import postgres from "postgres";
import { after } from "next/server";
import type { Region } from "../data.ts";
import { isCurrent, type Kept } from "../keep.ts";

const globalForDb = globalThis as unknown as { transmogSql?: postgres.Sql | null; transmogReady?: Promise<boolean> };

/** Kept in step with `db/transmog.sql`. Every statement is safe to repeat. */
const SCHEMA = `
create schema if not exists transmog;
revoke all on schema transmog from public;
create table if not exists transmog.icons (
  url       text primary key check (char_length(url) <= 300),
  type      text not null check (type in ('image/jpeg', 'image/png')),
  bytes     bytea not null check (octet_length(bytes) <= 200000),
  saved_at  timestamptz not null default now()
);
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
`;

/** The connection once its tables exist, or null to go without the store. */
async function db(): Promise<postgres.Sql | null> {
  if (globalForDb.transmogSql === undefined) {
    const url = (process.env.TRANSMOG_DATABASE_URL ?? process.env.TRANSMOG_POSTGRES_URL)?.trim();
    globalForDb.transmogSql = url
      ? postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 5, onnotice: () => {} })
      : null;
  }
  const sql = globalForDb.transmogSql;
  if (!sql) return null;
  globalForDb.transmogReady ??= sql
    .unsafe(SCHEMA)
    .simple()
    .then(() => true)
    .catch((e) => {
      quietly("schema", e);
      globalForDb.transmogReady = undefined;
      return false;
    });
  return (await globalForDb.transmogReady) ? sql : null;
}

function quietly(what: string, error: unknown) {
  console.error("transmog store", what, error instanceof Error ? error.message : error);
}

/** Run a write once the response is on its way; outside a request, now. */
function later(what: string, write: () => Promise<unknown>) {
  const run = () => write().catch((e) => quietly(what, e));
  try {
    after(run);
  } catch {
    void run();
  }
}

export type Stored<T> = { body: T; current: boolean };

/** Stored rows by key, each marked current or past its age. */
export async function readMany<T>(region: Region, kind: Kept, keys: string[]): Promise<Map<string, Stored<T>>> {
  const sql = await db();
  const out = new Map<string, Stored<T>>();
  if (!sql || keys.length === 0) return out;
  try {
    const rows = await sql<{ key: string; body: T; saved_at: Date }[]>`
      select key, body, saved_at from transmog.data
      where region = ${region} and kind = ${kind} and key = any(${keys})`;
    for (const r of rows) out.set(r.key, { body: r.body, current: isCurrent(kind, r.saved_at) });
  } catch (e) {
    quietly(`read ${kind}`, e);
  }
  return out;
}

export function writeMany(region: Region, kind: Kept, rows: { key: string; body: unknown }[]) {
  if (rows.length === 0) return;
  later(`write ${kind}`, async () => {
    const sql = await db();
    if (!sql) return;
    const values = rows.map((r) => ({ region, kind, key: r.key, body: sql.json(r.body as postgres.JSONValue) }));
    return sql`
      insert into transmog.data ${sql(values, "region", "kind", "key", "body")}
      on conflict (region, kind, key) do update set body = excluded.body, saved_at = now()`;
  });
}

/**
 * Read through the store: a current row is served as is; otherwise Blizzard
 * is asked and the answer kept. If Blizzard fails, an old row is better than
 * nothing. Null answers (not found) are not kept.
 */
export function remember<T>(region: Region, kind: Kept, key: string, load: () => Promise<T | null>): Promise<T | null> {
  // Visitors asking for the same thing at once share one trip to Blizzard,
  // so a cold copy (all the sets, say) is gathered once, not once each.
  const id = `${region}:${kind}:${key}`;
  let p = inFlight.get(id) as Promise<T | null> | undefined;
  if (!p) {
    p = readThrough(region, kind, key, load).finally(() => inFlight.delete(id));
    inFlight.set(id, p);
  }
  return p;
}

const inFlight = new Map<string, Promise<unknown>>();

async function readThrough<T>(region: Region, kind: Kept, key: string, load: () => Promise<T | null>): Promise<T | null> {
  const kept = (await readMany<T>(region, kind, [key])).get(key);
  if (kept?.current) return kept.body;
  try {
    const fresh = await load();
    if (fresh !== null && fresh !== undefined) writeMany(region, kind, [{ key, body: fresh }]);
    return fresh;
  } catch (e) {
    if (kept) return kept.body;
    throw e;
  }
}

export async function readIcon(url: string): Promise<{ type: string; bytes: Uint8Array } | null> {
  const sql = await db();
  if (!sql) return null;
  try {
    const [row] = await sql<{ type: string; bytes: Uint8Array }[]>`select type, bytes from transmog.icons where url = ${url}`;
    return row ?? null;
  } catch (e) {
    quietly("read icon", e);
    return null;
  }
}

export function writeIcon(url: string, type: string, bytes: Uint8Array) {
  if (bytes.byteLength > 200_000 || (type !== "image/jpeg" && type !== "image/png")) return;
  later("write icon", async () => {
    const sql = await db();
    if (!sql) return;
    await sql`
      insert into transmog.icons (url, type, bytes) values (${url}, ${type}, ${Buffer.from(bytes)})
      on conflict (url) do nothing`;
  });
}
