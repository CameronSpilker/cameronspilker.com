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
  /** The piece to wear for this look: the easiest one to get (see `byEase`). */
  pick: FoundItem;
  /** Every item with this look, easiest first. */
  items: FoundItem[];
};

export const lookKey = (item: FoundItem): number => item.appearance ?? -item.id;

export type LevelCap = "now" | "soon" | "any";
export type SortBy = "level" | "ilvlUp" | "ilvlDown" | "name";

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

const rank = (q: string | undefined) => {
  const i = (QUALITIES as readonly string[]).indexOf(q ?? "");
  return i < 0 ? QUALITIES.length : i;
};

/**
 * Easiest to get first. For a look, only the look matters, so the plainest
 * item wins: a lower quality (a green from the world or the auction house
 * before a blue from a dungeon, before an epic from a raid), then a lower
 * level, then a lower item level.
 */
export const byEase = (a: FoundItem, b: FoundItem) =>
  rank(a.quality) - rank(b.quality) || a.requiredLevel - b.requiredLevel || a.ilvl - b.ilvl || a.id - b.id;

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
    const sorted = [...list].sort(byEase);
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
export type Browsed = {
  looks: LookGroup[];
  hiddenCount: number;
  /** Looks of these kinds at any level and quality, so the page can say what the filters leave out. */
  total: number;
  /** How many more looks "Any level" would show with the other filters as they are. */
  aboveCap: number;
};

export function browse(items: FoundItem[], level: number, f: Filters, prefs: Prefs): Browsed {
  const shown = pick(items, level, f, prefs);
  const all = f.cap === "any" && !f.qualities.length && !f.text.trim();
  const total = all ? shown.looks.length : pick(items, level, { ...f, cap: "any", qualities: [], text: "" }, prefs).looks.length;
  const aboveCap = f.cap === "any" ? 0 : pick(items, level, { ...f, cap: "any" }, prefs).looks.length - shown.looks.length;
  return { ...shown, total, aboveCap };
}

function pick(items: FoundItem[], level: number, f: Filters, prefs: Prefs): { looks: LookGroup[]; hiddenCount: number } {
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
    ilvlUp: (a, b) => a.pick.ilvl - b.pick.ilvl,
    ilvlDown: (a, b) => b.pick.ilvl - a.pick.ilvl,
    name: (a, b) => a.pick.name.localeCompare(b.pick.name),
  };
  looks.sort((a, b) => Number(favs.has(b.key)) - Number(favs.has(a.key)) || order[f.sort](a, b) || a.key - b.key);
  return { looks, hiddenCount };
}

/** Where the worn item sits in the list, or -1 when no look shown has it. */
export function lookIndex(looks: LookGroup[], id: number | undefined): number {
  return id === undefined ? -1 : looks.findIndex((l) => l.items.some((i) => i.id === id));
}

/** The look one step along, round from the last to the first. From outside the list, Next starts at the top. */
export function stepLook(looks: LookGroup[], id: number | undefined, by: 1 | -1): LookGroup | undefined {
  if (!looks.length) return undefined;
  const at = lookIndex(looks, id);
  if (at < 0) return looks[by === 1 ? 0 : looks.length - 1];
  return looks[(at + by + looks.length) % looks.length];
}
