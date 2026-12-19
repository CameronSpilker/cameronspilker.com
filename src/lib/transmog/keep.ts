/**
 * How long a stored copy of Blizzard's data counts as current. Pure, so the
 * ages are tested; the database side is `server/store.ts`.
 *
 * Forever's items change only with a patch, so an item's details are asked
 * for again after a month, its icon URL after three, and a page of search
 * results after a week (the time a new patch's items take to show up). Icon
 * images are kept for good: a new picture gets a new URL.
 */

export type Kept = "item" | "icon" | "search";

const DAY = 86_400_000;

export const MAX_AGE: Record<Kept, number> = {
  item: 30 * DAY,
  icon: 90 * DAY,
  search: 7 * DAY,
};

export function isCurrent(kind: Kept, savedAt: Date, now = Date.now()): boolean {
  return now - savedAt.getTime() < MAX_AGE[kind];
}

/** One stored search per set of Blizzard parameters, in a fixed order. */
export function searchKey(params: URLSearchParams): string {
  return [...params]
    .filter(([k]) => k !== "namespace" && k !== "locale")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&")
    .slice(0, 400);
}
