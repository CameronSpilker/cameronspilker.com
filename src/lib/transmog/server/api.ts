/**
 * The planner's only server code: it holds the Blizzard API key and asks
 * Blizzard on a visitor's behalf. Game data (items, icons, search results) is
 * the same for everyone, so it is kept in Postgres (`store.ts`) and asked for
 * once; Next's fetch cache sits behind that. Characters are never stored, only
 * cached for five minutes so a refresh does not cost a call.
 *
 * Every call reads WoW Forever's data (the `-forever-` namespaces), so items,
 * bosses and characters are only ever Forever's.
 *
 * Blizzard does not let a page call its API without a secret, which is the
 * whole reason this exists. See the Transmog section of CLAUDE.md.
 */

import { NextResponse } from "next/server";
import { classById, queriesFor, type Region, type SlotKey } from "../data.ts";
import { itemSearchParams } from "../query.ts";
import { searchKey } from "../keep.ts";
import { readIcon as readStoredIcon, readMany, remember, writeIcon, writeMany } from "./store.ts";
import {
  isIconUrl,
  readCharacter,
  readDrops,
  readIcon,
  readMediaSearch,
  readItem,
  readRender,
  readSearch,
  type CharacterView,
  type FoundItem,
  type ItemDetail,
  type WornPiece,
} from "../blizzard.ts";

export class NotConfigured extends Error {}
export class Upstream extends Error {
  constructor(
    public status: number,
    where = "",
    detail = "",
  ) {
    super(`blizzard ${status} ${where} ${detail}`.trim());
  }
}

/** The start of an error body, for the log. Blizzard's errors are short JSON. */
async function snippet(res: Response): Promise<string> {
  return (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
}

export function transmogEnabled(): boolean {
  return Boolean(key(process.env.BLIZZARD_CLIENT_ID) && key(process.env.BLIZZARD_CLIENT_SECRET));
}

const DAY = 86_400;
let token: { value: string; expires: number } | null = null;

/** Keys pasted into a dashboard often carry a stray space or line break. */
const key = (v: string | undefined) => v?.trim() || undefined;

/**
 * A client credentials token. Battle.net's global token address comes first;
 * if it fails with a server error, the region's own one is tried.
 */
async function accessToken(region: Region = "us"): Promise<string> {
  const id = key(process.env.BLIZZARD_CLIENT_ID);
  const secret = key(process.env.BLIZZARD_CLIENT_SECRET);
  if (!id || !secret) throw new NotConfigured();
  if (token && token.expires > Date.now() + 60_000) return token.value;

  let failure: Upstream | null = null;
  for (const url of ["https://oauth.battle.net/token", `https://${region}.battle.net/oauth/token`]) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const body = (await res.json()) as { access_token?: string; expires_in?: number };
      if (!body.access_token) throw new Upstream(502, url, "no access_token");
      token = { value: body.access_token, expires: Date.now() + (body.expires_in ?? 3600) * 1000 };
      return token.value;
    }
    failure = new Upstream(res.status, url, await snippet(res));
    // A 4xx is about the key itself, which another address will not fix.
    if (res.status < 500) break;
  }
  throw failure ?? new Upstream(502, "token");
}

type Namespace = "static" | "dynamic" | "profile";

/** One Blizzard call. Null for a 404, which for a character means not found. */
async function get(region: Region, path: string, ns: Namespace, revalidate: number, params = new URLSearchParams()): Promise<unknown | null> {
  // WoW Forever is its own game in the API, with its own data in every namespace.
  params.set("namespace", `${ns}-forever-${region}`);
  params.set("locale", "en_US");
  const url = `https://${region}.api.blizzard.com${path}?${params}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${await accessToken(region)}` },
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return null;
    if (res.status === 401 && attempt === 0) {
      token = null;
      continue;
    }
    if (!res.ok) throw new Upstream(res.status, `${path}?namespace=${params.get("namespace")}`, await snippet(res));
    return res.json();
  }
  throw new Upstream(401);
}

/**
 * Icons for many items. Stored ones come from the database; the rest come
 * from one media search, so a page of results costs one request rather than
 * one per item (Blizzard allows 100 a second), and any the search misses are
 * asked for one by one. What Blizzard gives is stored for next time.
 */
async function iconsFor(region: Region, ids: number[]): Promise<Map<number, string>> {
  const unique = [...new Set(ids)];
  const kept = await readMany<string>(region, "icon", unique.map(String));
  const found = new Map<number, string>();
  for (const id of unique) {
    const k = kept.get(String(id));
    if (k?.current) found.set(id, k.body);
  }

  const wanted = unique.filter((id) => !found.has(id));
  let fetched = new Map<number, string>();
  if (wanted.length > 1) {
    const params = new URLSearchParams({ _tag: "item", id: wanted.join("||"), _pageSize: String(wanted.length) });
    fetched = await get(region, "/data/wow/search/media", "static", 30 * DAY, params)
      .then(readMediaSearch)
      .catch(() => new Map<number, string>());
  }
  const missing = wanted.filter((id) => !fetched.has(id));
  const singles = await Promise.all(missing.map(async (id) => [id, await iconFromBlizzard(region, id)] as const));
  for (const [id, url] of singles) if (url) fetched.set(id, url);

  writeMany(region, "icon", [...fetched].map(([id, url]) => ({ key: String(id), body: url })));
  for (const id of wanted) {
    const url = fetched.get(id) ?? kept.get(String(id))?.body;
    if (url) found.set(id, url);
  }
  return found;
}

async function iconFromBlizzard(region: Region, id: number): Promise<string | undefined> {
  try {
    return readIcon(await get(region, `/data/wow/media/item/${id}`, "static", 30 * DAY));
  } catch {
    return undefined;
  }
}

/**
 * An icon image, from the database or else from Blizzard's icon host (then
 * stored). Only URLs on that host pass `isIconUrl`, so this fetches nothing
 * else.
 */
export async function iconImage(url: string): Promise<{ type: string; bytes: Uint8Array } | null> {
  if (!isIconUrl(url)) return null;
  const kept = await readStoredIcon(url);
  if (kept) return kept;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 365 * DAY } }).catch(() => null);
  const type = res?.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!res?.ok || !type.startsWith("image/")) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  writeIcon(url, type, bytes);
  return { type, bytes };
}

export type WithIcon<T> = T & { icon?: string };

export type CharacterResult = Omit<CharacterView, "wearing"> & {
  wearing: WithIcon<WornPiece>[];
  render?: string;
};

/** `slug` is `name-surname`, already checked by `characterSlug`. */
export async function lookUpCharacter(region: Region, slug: string): Promise<CharacterResult | null> {
  const base = `/profile/wow/character/${encodeURIComponent(slug)}`;
  const [profile, equipment, media] = await Promise.all([
    get(region, base, "profile", 300),
    get(region, `${base}/equipment`, "profile", 300),
    get(region, `${base}/character-media`, "profile", 300).catch(() => null),
  ]);
  if (!profile) return null;
  const character = readCharacter(profile, equipment);
  if (!character) return null;
  const art = await iconsFor(region, character.wearing.map((w) => w.id));
  const wearing = character.wearing.map((w) => ({ ...w, icon: art.get(w.id) }));
  return { ...character, wearing, render: readRender(media) };
}

export async function searchItems(
  region: Region,
  classId: number,
  slot: SlotKey,
  level: number,
  text: string,
  page: number,
): Promise<{ items: WithIcon<FoundItem>[]; more: boolean }> {
  const cls = classById(classId);
  if (!cls) return { items: [], more: false };
  const pages = await Promise.all(
    queriesFor(slot, cls, level).map(async (q) => {
      const params = itemSearchParams(q, { level, text, page });
      const found = await remember(region, "search", searchKey(params), async () =>
        readSearch(await get(region, "/data/wow/search/item", "static", DAY, params)),
      );
      return found ?? { pageCount: 0, items: [] };
    }),
  );
  const seen = new Set<number>();
  const items = pages
    .flatMap((p) => p.items)
    .filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)))
    .sort((a, b) => b.id - a.id);
  const art = await iconsFor(region, items.map((i) => i.id));
  const withIcons = items.map((i) => ({ ...i, icon: art.get(i.id) }));
  return { items: withIcons, more: pages.some((p) => p.pageCount > page) };
}

export async function itemDetail(region: Region, id: number): Promise<WithIcon<ItemDetail> | null> {
  return remember(region, "item", String(id), () => itemFromBlizzard(region, id));
}

async function itemFromBlizzard(region: Region, id: number): Promise<WithIcon<ItemDetail> | null> {
  const params = new URLSearchParams({ "items.item.id": String(id), _pageSize: "5" });
  const [item, drops, art] = await Promise.all([
    get(region, `/data/wow/item/${id}`, "static", DAY),
    get(region, "/data/wow/search/journal-encounter", "static", DAY, params).catch(() => null),
    iconsFor(region, [id]).then((m) => m.get(id)),
  ]);
  const detail = readItem(item, readDrops(drops));
  return detail ? { ...detail, icon: art } : null;
}

/** JSON out, cached at the edge for `seconds` since none of it is private. */
export function json(body: unknown, seconds: number, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": seconds ? `public, s-maxage=${seconds}, stale-while-revalidate=${seconds}` : "no-store" },
  });
}

export function fail(error: string, status = 400) {
  return json({ error }, 0, status);
}

export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof NotConfigured) return fail("not_configured", 503);
    if (error instanceof Upstream) {
      console.error("transmog", error.message);
      return fail(error.status === 429 ? "busy" : "upstream", 502);
    }
    console.error("transmog", error);
    return fail("server_error", 500);
  }
}

/** TEMPORARY: see app/transmog/api/probe. Removed before merge. */
export function probe(path: string, params: URLSearchParams) {
  return get("us", path, "static", 60, params);
}
