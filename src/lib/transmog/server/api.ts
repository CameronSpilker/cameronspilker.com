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
import { kindFor, type Region, type SlotKey } from "../data.ts";
import { CATALOG_PAGES, catalogParams } from "../query.ts";
import type { ArmorSet } from "../sets.ts";
import { searchKey } from "../keep.ts";
import { readDisplay, type ItemModel } from "../model.ts";
import { readIcon as readStoredIcon, readMany, remember, writeIcon, writeMany } from "./store.ts";
import {
  isIconUrl,
  isRenderUrl,
  readCharacter,
  readClasses,
  readItemSet,
  readItemSetIndex,
  readItemLook,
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
type Game = "forever" | "retail";

async function get(
  region: Region,
  path: string,
  ns: Namespace,
  revalidate: number,
  params = new URLSearchParams(),
  game: Game = "forever",
): Promise<unknown | null> {
  // WoW Forever is its own game in the API, with its own data in every namespace.
  // Only an item's look may be read from another game's: see modelsFor.
  params.set("namespace", game === "retail" ? `${ns}-${region}` : `${ns}-${game}-${region}`);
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
    // Over the per second limit: wait a moment and try once more, no more.
    if (res.status === 429 && attempt === 0) {
      await new Promise((r) => setTimeout(r, 1000));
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
  // An empty string is a remembered "Blizzard has no icon", so it is not asked again.
  const none = new Set<number>();
  for (const id of unique) {
    const k = kept.get(String(id));
    if (!k?.current) continue;
    if (k.body) found.set(id, k.body);
    else none.add(id);
  }

  const wanted = unique.filter((id) => !found.has(id) && !none.has(id));
  const fetched = new Map<number, string>();
  if (wanted.length > 1) {
    // A hundred ids a call keeps the address a sensible length.
    const chunks = chunk(wanted, 100);
    const maps = await Promise.all(
      chunks.map((ids) =>
        get(region, "/data/wow/search/media", "static", 30 * DAY, new URLSearchParams({ _tag: "item", id: ids.join("||"), _pageSize: String(ids.length) }))
          .then(readMediaSearch)
          .catch(() => new Map<number, string>()),
      ),
    );
    for (const m of maps) for (const [id, url] of m) fetched.set(id, url);
  }
  // One by one only for a few stragglers; a big catalog goes without rather than spend hundreds of calls.
  const missing = wanted.filter((id) => !fetched.has(id)).slice(0, 20);
  const singles = await Promise.all(missing.map(async (id) => [id, await iconFromBlizzard(region, id)] as const));
  const absent: number[] = [];
  for (const [id, url] of singles) {
    if (url) fetched.set(id, url);
    else if (url === null) absent.push(id);
  }

  writeMany(region, "icon", [
    ...[...fetched].map(([id, url]) => ({ key: String(id), body: url })),
    ...absent.map((id) => ({ key: String(id), body: "" })),
  ]);
  for (const id of wanted) {
    const url = fetched.get(id) ?? kept.get(String(id))?.body;
    if (url) found.set(id, url);
  }
  return found;
}

/** The icon URL; null when Blizzard says there is none; undefined when the call failed, so it is asked again. */
async function iconFromBlizzard(region: Region, id: number): Promise<string | null | undefined> {
  try {
    return readIcon(await get(region, `/data/wow/media/item/${id}`, "static", 30 * DAY)) ?? null;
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
  // A character's picture changes when they do, so it is passed through rather than stored.
  if (isRenderUrl(url)) {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } }).catch(() => null);
    const type = res?.headers.get("content-type")?.split(";")[0].trim() ?? "";
    if (!res?.ok || !type.startsWith("image/")) return null;
    return { type, bytes: new Uint8Array(await res.arrayBuffer()) };
  }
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

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Run `work` over `list` a few at a time, so a big job stays under Blizzard's 100 a second. */
async function inTurn<T, R>(list: T[], at: number, work: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (const part of chunk(list, at)) out.push(...(await Promise.all(part.map(work))));
  return out;
}

/** Every item of one kind (all plate helms, all daggers) at every level, with icons. */
export async function catalog(
  region: Region,
  slot: SlotKey,
  kindKey: string,
): Promise<{ items: WithIcon<FoundItem>[] } | null> {
  const kind = kindFor(slot, kindKey);
  if (!kind) return null;
  const params = catalogParams(kind.query);
  const page = await remember(region, "search", searchKey(params), async () => {
    const first = readSearch(await get(region, "/data/wow/search/item", "static", DAY, params));
    // One page holds a whole kind today; if a patch ever pushes one past it,
    // the rest are read too (a few at most) rather than silently left out.
    const more = Math.min(first.pageCount, CATALOG_PAGES) - 1;
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, more) }, (_, i) =>
        get(region, "/data/wow/search/item", "static", DAY, catalogParams(kind.query, i + 2)).then((b) => readSearch(b)),
      ),
    );
    return { items: [...first.items, ...rest.flatMap((p) => p.items)], pageCount: first.pageCount };
  });
  const items = page?.items ?? [];
  const art = await iconsFor(region, items.map((i) => i.id));
  return { items: items.map((i) => ({ ...i, icon: art.get(i.id) })) };
}

/**
 * Classic's armor sets with their pieces, gathered once and kept: the set
 * list, each set, the first piece of each (for the classes it is kept to),
 * then every piece in searches of a hundred. A few hundred calls once a week.
 */
export type SetWithIcons = Omit<ArmorSet, "pieces"> & { pieces: WithIcon<FoundItem>[] };

export async function armorSets(region: Region): Promise<{ sets: SetWithIcons[] }> {
  const sets =
    (await remember(region, "search", "sets:v1", async () => {
      const ids = readItemSetIndex(await get(region, "/data/wow/item-set/index", "static", DAY));
      const raw = (await inTurn(ids, 20, (id) => get(region, `/data/wow/item-set/${id}`, "static", DAY).catch(() => null))).map(readItemSet);
      const found = raw.filter((s): s is NonNullable<typeof s> => s !== null);
      const classes = await inTurn(found, 20, (s) =>
        get(region, `/data/wow/item/${s.items[0]}`, "static", DAY)
          .then(readClasses)
          .catch(() => undefined),
      );
      const allIds = [...new Set(found.flatMap((s) => s.items))];
      const pages = await inTurn(chunk(allIds, 100), 5, (ids) =>
        get(region, "/data/wow/search/item", "static", DAY, new URLSearchParams({ id: ids.join("||"), _pageSize: String(ids.length) }))
          .then(readSearch)
          .catch(() => ({ items: [] as FoundItem[], pageCount: 0 })),
      );
      const byId = new Map(pages.flatMap((p) => p.items).map((i) => [i.id, i]));
      const out: ArmorSet[] = found.map((s, i) => ({
        id: s.id,
        name: s.name,
        classes: classes[i],
        pieces: s.items.map((id) => byId.get(id)).filter((p): p is FoundItem => p !== undefined),
      }));
      return out.filter((s) => s.pieces.length);
    })) ?? [];
  const art = await iconsFor(region, sets.flatMap((s) => s.pieces.map((p) => p.id)));
  return { sets: sets.map((s) => ({ ...s, pieces: s.pieces.map((p) => ({ ...p, icon: art.get(p.id) })) })) };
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

/** How long the edge may answer with an old catalog or set list while it gets a new one. */
export const STALE = 7 * DAY;

/**
 * JSON out, cached at the edge for `seconds` since none of it is private. For
 * `stale` seconds after that the old copy is still sent at once and refreshed
 * behind it, so nobody waits.
 */
export function json(body: unknown, seconds: number, status = 200, stale = seconds) {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": seconds ? `public, s-maxage=${seconds}, stale-while-revalidate=${stale}` : "no-store" },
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

/**
 * What the 3D viewer draws for an appearance: its display id. Asked for once
 * per appearance and kept with the items.
 */
export async function displayFor(region: Region, appearance: number, game: Game = "forever"): Promise<number | null> {
  // Each game numbers appearances its own way, so the key names the game.
  const key = game === "forever" ? `look:${appearance}` : `look:${game}:${appearance}`;
  const found = await remember<{ display: number }>(region, "item", key, async () => {
    const path = `/data/wow/item-appearance/${appearance}`;
    const display = readDisplay(
      await get(region, path, "static", 30 * DAY, undefined, game).catch((e) => {
        console.warn(`transmog: appearance ${appearance} (${game})`, e instanceof Error ? e.message : e);
        return null;
      }),
    );
    return display ? { display } : null;
  });
  return found?.display ?? null;
}

/**
 * What the 3D viewer needs for each item: its display id and inventory type.
 * Items are looked up in searches of up to a hundred ids, then each new
 * appearance once; the answer per item is kept with the items.
 */
export async function modelsFor(region: Region, ids: number[]): Promise<Record<number, ItemModel>> {
  const unique = [...new Set(ids)];
  const kept = await readMany<ItemModel>(region, "item", unique.map((id) => `model:${id}`));
  const out: Record<number, ItemModel> = {};
  for (const id of unique) {
    const k = kept.get(`model:${id}`);
    // A piece with no display is asked for again, in case Blizzard fills it in.
    if (k?.current && k.body.display) out[id] = k.body;
  }
  const wanted = unique.filter((id) => !out[id]);
  if (wanted.length) {
    const pages = await Promise.all(
      chunk(wanted, 100).map((part) =>
        get(region, "/data/wow/search/item", "static", DAY, new URLSearchParams({ id: part.join("||"), _pageSize: String(part.length) }))
          .then((b) => readSearch(b, true))
          .catch(() => ({ items: [] as FoundItem[], pageCount: 0 })),
      ),
    );
    type Look = { appearance?: number; type?: string; game?: Game };
    const byId = new Map<number, Look>(pages.flatMap((p) => p.items).map((i) => [i.id, i]));
    // A few items are missing from the search; ask for those one by one.
    // Forever's game data lacks some Classic items a character can still wear
    // or show (Vanquisher's Sword, 10823, is one). Retail's data has them, and
    // its display ids are the ones Wowhead's Forever models use, so the look
    // comes from there. (Classic's data has the item but not its appearance.)
    const strays = wanted.filter((id) => !byId.get(id)?.appearance).slice(0, 5);
    await Promise.all(
      strays.map(async (id) => {
        const path = `/data/wow/item/${id}`;
        let look: Look = readItemLook(await get(region, path, "static", 30 * DAY).catch(() => null));
        if (!look.appearance) {
          const retail = readItemLook(
            await get(region, path, "static", 30 * DAY, undefined, "retail").catch((e) => {
              console.warn(`transmog: item ${id} (retail)`, e instanceof Error ? e.message : e);
              return null;
            }),
          );
          if (retail.appearance) look = { ...retail, type: look.type ?? retail.type, game: "retail" };
        }
        if (look.appearance || look.type) byId.set(id, look);
      }),
    );
    const fresh: { key: string; body: ItemModel }[] = [];
    await inTurn(wanted, 10, async (id) => {
      const item = byId.get(id);
      if (!item) return;
      const display = item.appearance ? await displayFor(region, item.appearance, item.game).catch(() => null) : null;
      out[id] = { display, type: item.type };
      if (display) fresh.push({ key: `model:${id}`, body: out[id] });
    });
    writeMany(region, "item", fresh);
  }
  return out;
}
