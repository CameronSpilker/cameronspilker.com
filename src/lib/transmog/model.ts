/**
 * The in-page 3D preview. It runs Wowhead's model viewer, whose files live on
 * Wowhead's file host. That host does not let other sites' pages read them, so
 * `/transmog/model/...` passes Classic's viewer files through from this site,
 * and the CDN keeps each one. Cameron chose that for a personal project, knowing
 * the files are Wowhead's. Pure, so it is tested.
 */

import type { SlotKey } from "./data.ts";

export const MODEL_HOST = "https://wow.zamimg.com";

/**
 * Wowhead's current Classic viewer build. The plain `classic/viewer/viewer.min.js`
 * is an old build whose model files are gone. If models stop loading after a
 * Wowhead update, read the new build path off Wowhead's Classic dressing room
 * (the viewer.min.js it loads) and change it here.
 */
export const VIEWER_BUILD = "modelviewer/classic/deployment/viewer/35ee72d/viewer.min.js";

/** Only the Classic viewer and its game data, and nothing else on that host. */
const MODEL_PATH = /^modelviewer\/classic\/[a-z0-9_\-/.]{1,200}$/i;

/** The path to fetch on Wowhead's host, or null when it is not a viewer file. */
export function modelPath(segments: readonly string[]): string | null {
  const path = segments.join("/");
  if (!MODEL_PATH.test(path)) return null;
  if (segments.some((s) => s === "" || s === "." || s === "..")) return null;
  return path;
}

/**
 * Where else to look when Classic's data has no file: items new to WoW Forever
 * are only in Wowhead's retail ("live") data. File ids are the same in both,
 * so the live copy stands in. Only game data falls back, never the viewer code
 * or the character models and faces, which must stay Classic's.
 */
export function liveFallback(path: string): string | null {
  const m = /^modelviewer\/classic\/((meta\/(armor|item|itemvisual)|m2|skin|bone|textures)\/.+)$/.exec(path);
  return m ? `modelviewer/live/${m[1]}` : null;
}

/** The viewer's own code changes now and then; its game data does not. */
export function modelCache(path: string): string {
  return /\.(js|css)$/i.test(path)
    ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800"
    : "public, max-age=604800, s-maxage=31536000, immutable";
}

/** `item_display_info_id` from Blizzard's `/data/wow/item-appearance/{id}`: what the viewer draws. */
export function readDisplay(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const id = (body as Record<string, unknown>).item_display_info_id;
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : null;
}

/** The viewer's model for a race: the male one, which the viewer numbers race * 2 - 1. Cameron chose male only. */
export const maleModel = (raceId: number) => raceId * 2 - 1;

/**
 * The viewer slot a piece goes in: Blizzard's inventory type, by number, the
 * way Wowhead's dressing room passes it, with weapons placed by the hand they
 * are in.
 */
const BY_TYPE: Record<string, number> = {
  HEAD: 1,
  SHOULDER: 3,
  BODY: 4,
  CHEST: 5,
  WAIST: 6,
  LEGS: 7,
  FEET: 8,
  WRIST: 9,
  HAND: 10,
  CLOAK: 16,
  TABARD: 19,
  ROBE: 20,
};

export function viewerSlot(slot: SlotKey, type: string | undefined): number | null {
  if (slot === "mainHand") return 21;
  if (slot === "offHand") return type === "SHIELD" ? 14 : type === "HOLDABLE" ? 23 : 22;
  if (slot === "ranged") return type === "THROWN" ? 25 : type === "RANGEDRIGHT" ? 26 : 15;
  if (type && BY_TYPE[type]) return BY_TYPE[type];
  const fallback: Partial<Record<SlotKey, number>> = {
    head: 1,
    shoulder: 3,
    shirt: 4,
    chest: 5,
    waist: 6,
    legs: 7,
    feet: 8,
    wrist: 9,
    hands: 10,
    back: 16,
    tabard: 19,
  };
  return fallback[slot] ?? null;
}

/** What the viewer needs for one item: what to draw and what kind of piece it is. */
export type ItemModel = { display: number | null; type?: string };
