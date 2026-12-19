/**
 * Readers for Blizzard's Game Data and Profile API responses.
 *
 * Pure: each takes parsed JSON and returns the small shape the page uses, or
 * leaves a field out when the response does not have it. The API is documented
 * but its responses vary by item and expansion, so nothing here assumes a field
 * is present.
 */

import { slotByBlizzard, type Gender, type SlotKey } from "./data.ts";

type Json = Record<string, unknown>;

const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** Search results name things as `{ en_US: "..." }`; single reads give a string. */
function text(v: unknown): string | undefined {
  if (typeof v === "string") return v || undefined;
  return str(obj(v).en_US);
}

export type WornPiece = { slot: SlotKey; id: number; name: string };

export type CharacterView = {
  name: string;
  /** Forever characters have a surname in place of a realm. */
  surname: string;
  level: number;
  classId: number;
  className: string;
  raceId: number;
  raceName: string;
  gender: Gender;
  /** What each visible slot looks like now: the transmog if there is one. */
  wearing: WornPiece[];
};

export function readCharacter(profile: unknown, equipment: unknown): CharacterView | null {
  const p = obj(profile);
  const name = str(p.name);
  const classId = num(obj(p.character_class).id);
  const raceId = num(obj(p.race).id);
  if (!name || !classId || !raceId) return null;

  const wearing: WornPiece[] = [];
  for (const raw of arr(obj(equipment).equipped_items)) {
    const e = obj(raw);
    const slot = slotByBlizzard(str(obj(e.slot).type) ?? "");
    if (!slot) continue;
    const mog = obj(obj(e.transmog).item);
    const id = num(mog.id) ?? num(obj(e.item).id);
    const itemName = text(mog.name) ?? text(e.name);
    if (id) wearing.push({ slot: slot.key, id, name: itemName ?? `Item ${id}` });
  }

  return {
    name,
    surname: text(p.surname) ?? text(obj(p.surname).name) ?? "",
    level: num(p.level) ?? 1,
    classId,
    className: text(obj(p.character_class).name) ?? "",
    raceId,
    raceName: text(obj(p.race).name) ?? "",
    gender: str(obj(p.gender).type) === "FEMALE" ? "female" : "male",
    wearing,
  };
}

/** A character picture on Blizzard's render host. */
const RENDER_URL = /^https:\/\/render(-[a-z]{2})?\.worldofwarcraft\.com\/[a-z0-9-]+\/character\/[a-z0-9/_-]+\.(jpg|png)$/;

export function isRenderUrl(url: unknown): url is string {
  return typeof url === "string" && RENDER_URL.test(url) && !url.includes("..");
}

/** The full body render, else the inset, else nothing. */
export function readRender(media: unknown): string | undefined {
  const assets = arr(obj(media).assets).map(obj);
  const pick = (key: string) => str(assets.find((a) => a.key === key)?.value);
  return pick("main-raw") ?? pick("main") ?? pick("inset");
}

/** Blizzard's icon host, in either of the forms it uses (`render.` and `render-us.`). */
const ICON_URL = /^https:\/\/render(-[a-z]{2})?\.worldofwarcraft\.com\/[a-z0-9/_-]*icons\/[a-z0-9/_.-]+\.(jpg|png)$/;

export function isIconUrl(url: unknown): url is string {
  return typeof url === "string" && url.length < 200 && ICON_URL.test(url) && !url.includes("..");
}

/**
 * Where the page loads an icon from: this site, which fetches it from Blizzard
 * once and lets the CDN keep it, as Blizzard's media guide asks rather than
 * linking straight to its servers.
 */
/** A character render, served through this site like the icons. */
export function renderSrc(url: string | undefined): string | undefined {
  return isRenderUrl(url) ? `/transmog/icon?u=${encodeURIComponent(url)}` : undefined;
}

export function iconSrc(url: string | undefined): string | undefined {
  return isIconUrl(url) ? `/transmog/icon?u=${encodeURIComponent(url)}` : undefined;
}

function iconOf(assets: unknown): string | undefined {
  const icon = arr(assets)
    .map(obj)
    .find((a) => a.key === "icon");
  return isIconUrl(icon?.value) ? icon.value : undefined;
}

export function readIcon(media: unknown): string | undefined {
  return iconOf(obj(media).assets);
}

/** Icons from one `/data/wow/search/media?_tag=item&id=1||2` call, by item id. */
export function readMediaSearch(body: unknown): Map<number, string> {
  const out = new Map<number, string>();
  for (const r of arr(obj(body).results)) {
    const d = obj(obj(r).data);
    const id = num(d.id);
    const url = iconOf(d.assets);
    if (id && url) out.set(id, url);
  }
  return out;
}

export type Quality = "POOR" | "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY" | "ARTIFACT" | "HEIRLOOM";

export type FoundItem = {
  id: number;
  name: string;
  requiredLevel: number;
  /** Item level, the game's measure of how strong it is. */
  ilvl: number;
  kind: string;
  quality?: string;
  /** Items with the same appearance look exactly alike on a character. */
  appearance?: number;
  /** Inventory type (HEAD, ROBE, ...), so a set's pieces find their slots. */
  type: string;
  itemClass?: number;
  subclass?: number;
};

export type SearchPage = { items: FoundItem[]; pageCount: number };

/** `all` keeps grey items and placeholders, for looking up items already worn. */
export function readSearch(body: unknown, all = false): SearchPage {
  const b = obj(body);
  const items: FoundItem[] = [];
  for (const r of arr(b.results)) {
    const d = obj(obj(r).data);
    const id = num(d.id);
    const name = text(d.name);
    if (!id || !name) continue;
    // A grey item is a vendor trash look; it clutters every slot.
    const quality = str(obj(d.quality).type);
    if (quality === "POOR" && !all) continue;
    // Blizzard's placeholder items ("DNT LEGS", "[PH] ...") are not in the game.
    if (!all && /^(DNT\b|\[PH\]|Transmog UI\b)/i.test(name)) continue;
    items.push({
      id,
      name,
      requiredLevel: num(d.required_level) ?? 0,
      ilvl: num(d.level) ?? 0,
      kind: text(obj(d.item_subclass).name) ?? text(obj(d.inventory_type).name) ?? "",
      quality,
      appearance: num(obj(arr(d.appearances)[0]).id),
      type: str(obj(d.inventory_type).type) ?? "",
      itemClass: num(obj(d.item_class).id),
      subclass: num(obj(d.item_subclass).id),
    });
  }
  return { items, pageCount: num(b.pageCount) ?? 1 };
}

/** An item's first appearance and inventory type from `/data/wow/item/{id}`. */
export function readItemLook(body: unknown): { appearance?: number; type?: string } {
  const b = obj(body);
  return { appearance: num(obj(arr(b.appearances)[0]).id), type: str(obj(b.inventory_type).type) };
}

export type ItemSet = { id: number; name: string; items: number[] };

/** `/data/wow/item-set/{id}`: a named set and the ids of its pieces. */
export function readItemSet(body: unknown): ItemSet | null {
  const b = obj(body);
  const id = num(b.id);
  const name = text(b.name);
  const items = arr(b.items)
    .map((i) => num(obj(i).id))
    .filter((i): i is number => i !== undefined);
  return id && name && items.length ? { id, name, items } : null;
}

/** `/data/wow/item-set/index`: every set's id. */
export function readItemSetIndex(body: unknown): number[] {
  return arr(obj(body).item_sets)
    .map((s) => num(obj(s).id))
    .filter((i): i is number => i !== undefined);
}

export type Source =
  | { kind: "drop"; boss: string; instance: string; more: number }
  | { kind: "auction" }
  | { kind: "unknown" };

export type ItemDetail = {
  id: number;
  name: string;
  quality?: string;
  requiredLevel: number;
  binding?: string;
  source: Source;
};

/** Encounters from `/data/wow/search/journal-encounter` whose loot has the item. */
export function readDrops(body: unknown): { boss: string; instance: string }[] {
  const out: { boss: string; instance: string }[] = [];
  for (const r of arr(obj(body).results)) {
    const d = obj(obj(r).data);
    const boss = text(d.name);
    const instance = text(obj(d.instance).name);
    if (boss && instance) out.push({ boss, instance });
  }
  return out;
}

/**
 * Where to go for an item. A boss that drops it beats everything; failing that,
 * an item that binds when equipped can be traded, so the auction house is the
 * place to look. Anything else (quests, vendors, world drops, the shop) the API
 * does not say, so the page sends the person to Wowhead's sources tab.
 */
export function readItem(item: unknown, drops: { boss: string; instance: string }[]): ItemDetail | null {
  const i = obj(item);
  const id = num(i.id);
  const name = text(i.name);
  if (!id || !name) return null;
  const binding = str(obj(obj(i.preview_item).binding).type);
  let source: Source = { kind: "unknown" };
  if (drops.length) source = { kind: "drop", boss: drops[0].boss, instance: drops[0].instance, more: drops.length - 1 };
  else if (binding === "ON_EQUIP") source = { kind: "auction" };
  return {
    id,
    name,
    quality: str(obj(i.quality).type),
    requiredLevel: num(i.required_level) ?? 0,
    binding,
    source,
  };
}

/** The classes an item is kept to (a tier set's), or undefined when any class may use it. */
export function readClasses(item: unknown): number[] | undefined {
  const links = arr(obj(obj(obj(obj(item).preview_item).requirements).playable_classes).links);
  const ids = links.map((l) => num(obj(l).id)).filter((i): i is number => i !== undefined);
  return ids.length ? ids : undefined;
}
