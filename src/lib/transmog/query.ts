/**
 * Checks on what a visitor types, and the query strings sent to Blizzard.
 *
 * The API routes only ever call Blizzard with values that passed these, so they
 * are never a general proxy: a realm is a slug, a name is letters, an id is a
 * whole number, and the search fields are built here rather than passed along.
 */

import { MAX_LEVEL, type ItemQuery } from "./data.ts";

/** "Area 52" or "Mal'Ganis" to "area-52" or "malganis", as Blizzard names realms. */
export function realmSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isRealmSlug(value: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 40;
}

/**
 * Character names are 2 to 12 letters, accents allowed, nothing else. Blizzard
 * wants them lower case in the path.
 */
export function characterName(input: string): string | null {
  const name = input.trim().toLocaleLowerCase();
  if (!/^\p{L}{2,12}$/u.test(name)) return null;
  return name;
}

export function positiveInt(value: string | null, max = 10_000_000): number | null {
  if (!value || !/^\d{1,9}$/.test(value)) return null;
  const n = Number(value);
  return n > 0 && n <= max ? n : null;
}

export function clampLevel(value: number): number {
  if (!Number.isFinite(value)) return MAX_LEVEL;
  return Math.min(MAX_LEVEL, Math.max(1, Math.round(value)));
}

/** A search box entry: trimmed, short, and only characters a name could hold. */
export function searchText(input: string | null): string {
  if (!input) return "";
  return input
    .replace(/[^\p{L}\p{N}' -]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

export const PAGE_SIZE = 24;

/**
 * Query string for `/data/wow/search/item`. `||` means any of; `[0,70]` is a
 * range. Newest items first, which in practice puts the current expansion's
 * looks on top.
 */
export function itemSearchParams(q: ItemQuery, opts: { level: number; text: string; page: number }): URLSearchParams {
  const p = new URLSearchParams();
  p.set("item_class.id", String(q.itemClass));
  if (q.subclasses?.length) p.set("item_subclass.id", q.subclasses.join("||"));
  p.set("inventory_type.type", q.inventoryTypes.join("||"));
  p.set("required_level", `[0,${clampLevel(opts.level)}]`);
  if (opts.text) p.set("name.en_US", opts.text);
  p.set("orderby", "id:desc");
  p.set("_pageSize", String(PAGE_SIZE));
  p.set("_page", String(Math.max(1, Math.floor(opts.page))));
  return p;
}
