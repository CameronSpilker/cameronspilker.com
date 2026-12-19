/**
 * Browsing a slot's gear: group items that look alike, filter, sort, and keep
 * a person's hidden and favourite looks. Pure, so it is tested; the picker
 * owns the taps.
 *
 * A "look" is one appearance: Blizzard gives every item an appearance id, and
 * items that share one are drawn exactly alike on a character. So fifty helms
 * can be a dozen looks, and hiding a look hides every helm that wears it.
 */

import type { FoundItem } from "./blizzard.ts";

export type LookGroup = {
  /** The appearance id, or the item's own id (negated) when Blizzard gave none. */
  key: number;
  /** The piece to wear for this look: the one you can use soonest. */
  pick: FoundItem;
  /** Every item with this look, soonest first. */
  items: FoundItem[];
};

export const lookKey = (item: FoundItem): number => item.appearance ?? -item.id;

export type LevelCap = "now" | "soon" | "any";
export type SortBy = "level" | "ilvl" | "name";

export const QUALITIES = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"] as const;

export type Filters = {
  cap: LevelCap;
  /** Qualities to show; empty shows them all. */
  qualities: string[];
  text: string;
  sort: SortBy;
  showHidden: boolean;
  favouritesOnly: boolean;
};

export const DEFAULT_FILTERS: Filters = {
  cap: "soon",
  qualities: [],
  text: "",
  sort: "level",
  showHidden: false,
  favouritesOnly: false,
};

/** How far ahead "soon" looks: a couple of levels past where you are. */
export const SOON = 2;

export function maxLevelFor(cap: LevelCap, level: number): number {
  if (cap === "now") return level;
  if (cap === "soon") return level + SOON;
  return Infinity;
}

const byPick = (a: FoundItem, b: FoundItem) => a.requiredLevel - b.requiredLevel || b.ilvl - a.ilvl || a.id - b.id;

export function groupLooks(items: FoundItem[]): LookGroup[] {
  const groups = new Map<number, FoundItem[]>();
  for (const item of items) {
    const key = lookKey(item);
    const list = groups.get(key);
    if (list) {
      if (!list.some((i) => i.id === item.id)) list.push(item);
    } else groups.set(key, [item]);
  }
  return [...groups].map(([key, list]) => {
    const sorted = [...list].sort(byPick);
    return { key, pick: sorted[0], items: sorted };
  });
}

export type Prefs = { hidden: number[]; favourites: number[] };

export const PREFS_KEY = "transmog.prefs.v1";

/** Hidden and favourite looks from `localStorage`, checked since it can be edited by hand. */
export function readPrefs(raw: string | null): Prefs {
  const ints = (v: unknown) => (Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)).slice(0, 5000) : []);
  try {
    const o = JSON.parse(raw ?? "{}") as Record<string, unknown>;
    return { hidden: ints(o.hidden), favourites: ints(o.favourites) };
  } catch {
    return { hidden: [], favourites: [] };
  }
}

export function toggle(list: number[], key: number): number[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

/**
 * The looks to show, in order. An item counts only if it passes the level cap,
 * quality and text; a look shows if any of its items does, and offers only
 * those. Favourites come first, then the chosen order.
 */
export function browse(items: FoundItem[], level: number, f: Filters, prefs: Prefs): { looks: LookGroup[]; hiddenCount: number } {
  const max = maxLevelFor(f.cap, level);
  const text = f.text.trim().toLowerCase();
  const fits = (i: FoundItem) =>
    i.requiredLevel <= max && (!f.qualities.length || f.qualities.includes(i.quality ?? "")) && (!text || i.name.toLowerCase().includes(text));

  const hidden = new Set(prefs.hidden);
  const favs = new Set(prefs.favourites);
  let hiddenCount = 0;
  const looks: LookGroup[] = [];
  for (const g of groupLooks(items.filter(fits))) {
    if (hidden.has(g.key)) {
      hiddenCount++;
      if (!f.showHidden) continue;
    }
    if (f.favouritesOnly && !favs.has(g.key)) continue;
    looks.push(g);
  }

  const order: Record<SortBy, (a: LookGroup, b: LookGroup) => number> = {
    // Closest to your level first: the best looks you can wear now or soon.
    level: (a, b) => b.pick.requiredLevel - a.pick.requiredLevel || b.pick.ilvl - a.pick.ilvl,
    ilvl: (a, b) => Math.max(...b.items.map((i) => i.ilvl)) - Math.max(...a.items.map((i) => i.ilvl)),
    name: (a, b) => a.pick.name.localeCompare(b.pick.name),
  };
  looks.sort((a, b) => Number(favs.has(b.key)) - Number(favs.has(a.key)) || order[f.sort](a, b) || a.key - b.key);
  return { looks, hiddenCount };
}
