/**
 * Checks on what a visitor types, and the query strings sent to Blizzard.
 *
 * The API routes only ever call Blizzard with values that passed these, so they
 * are never a general proxy: a name is letters, an id is a whole number, and
 * the search fields are built here rather than passed along.
 */

import { MAX_LEVEL, type ItemQuery } from "./data.ts";

/**
 * WoW Forever has no realms: a character is its first name and surname, and
 * Blizzard addresses it as `name-surname` in lower case. Each part is letters
 * only (accents allowed): 2 to 12 for a name, up to 24 for a surname.
 */
export function characterSlug(name: string, surname: string): string | null {
  const first = name.trim().toLocaleLowerCase();
  const last = surname.trim().toLocaleLowerCase();
  if (!/^\p{L}{2,12}$/u.test(first) || !/^\p{L}{2,24}$/u.test(last)) return null;
  return `${first}-${last}`;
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

/** Blizzard's largest page. A whole kind (all plate helms, all daggers) fits in one. */
export const CATALOG_PAGE = 1000;

/** The most pages one kind may take, as a ceiling on calls should a kind ever outgrow one. */
export const CATALOG_PAGES = 3;

/**
 * Query string for `/data/wow/search/item` that asks for every item of one
 * kind at every level, so the page can filter and group without asking again.
 * `||` means any of.
 */
export function catalogParams(q: ItemQuery, page = 1): URLSearchParams {
  const p = new URLSearchParams();
  p.set("item_class.id", String(q.itemClass));
  if (q.subclasses?.length) p.set("item_subclass.id", q.subclasses.join("||"));
  p.set("inventory_type.type", q.inventoryTypes.join("||"));
  p.set("orderby", "id");
  p.set("_pageSize", String(CATALOG_PAGE));
  p.set("_page", String(Math.max(1, Math.floor(page))));
  return p;
}
