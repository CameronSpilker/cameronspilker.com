/**
 * Outfits: what a person put together, kept in their own browser.
 *
 * Nothing here is stored on a server. The page keeps its address in step with
 * the outfit (the URL fragment, which never reaches a server), so a bookmark or
 * a link texted to yourself is a complete save: pieces, ticks and name. Saved
 * outfits also live in `localStorage` as a list. Everything read back from
 * either is checked, since both can be edited by hand.
 */

import { MAX_LEVEL, SLOTS, classById, isRegion, isSlotKey, raceById, type Gender, type Region, type SlotKey } from "./data.ts";
import { isIconUrl } from "./blizzard.ts";

export type Piece = { id: number; name?: string; icon?: string };
export type Pieces = Partial<Record<SlotKey, Piece>>;

export type Look = {
  classId: number;
  raceId: number;
  gender: Gender;
  level: number;
  /** Set when the look came from a real character. */
  character?: { region: Region; name: string; surname: string };
};

export type Outfit = {
  id: string;
  name: string;
  savedAt: number;
  look: Look;
  pieces: Pieces;
  /** Slots the person has ticked off as collected. */
  got: SlotKey[];
};

export const STORAGE_KEY = "transmog.outfits.v1";
export const MAX_OUTFITS = 50;

const isInt = (v: unknown, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v > 0 && v <= max;

export function readLook(v: unknown): Look | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!isInt(o.classId, 99) || !classById(o.classId)) return null;
  if (!isInt(o.raceId, 999)) return null;
  if (o.gender !== "male" && o.gender !== "female") return null;
  if (!isInt(o.level, MAX_LEVEL)) return null;
  const look: Look = { classId: o.classId, raceId: o.raceId, gender: o.gender, level: o.level };
  const c = o.character as Record<string, unknown> | undefined;
  if (c && isRegion(c.region) && typeof c.name === "string" && typeof c.surname === "string") {
    look.character = { region: c.region, name: c.name.slice(0, 12), surname: c.surname.slice(0, 24) };
  }
  return look;
}

export function readPieces(v: unknown): Pieces {
  const out: Pieces = {};
  if (!v || typeof v !== "object") return out;
  for (const [k, p] of Object.entries(v as Record<string, unknown>)) {
    if (!isSlotKey(k) || !p || typeof p !== "object") continue;
    const q = p as Record<string, unknown>;
    if (!isInt(q.id, 10_000_000)) continue;
    const piece: Piece = { id: q.id };
    if (typeof q.name === "string") piece.name = q.name.slice(0, 120);
    if (isIconUrl(q.icon)) piece.icon = q.icon;
    out[k] = piece;
  }
  return out;
}

export function parseOutfits(raw: string | null): Outfit[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: Outfit[] = [];
  for (const v of data.slice(0, MAX_OUTFITS)) {
    if (!v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    const look = readLook(o.look);
    if (!look || typeof o.id !== "string" || typeof o.name !== "string") continue;
    out.push({
      id: o.id.slice(0, 40),
      name: o.name.slice(0, 60),
      savedAt: typeof o.savedAt === "number" ? o.savedAt : 0,
      look,
      pieces: readPieces(o.pieces),
      got: Array.isArray(o.got) ? o.got.filter(isSlotKey) : [],
    });
  }
  return out;
}

/** Puts an outfit first, replacing an older copy with the same id. */
export function upsertOutfit(list: Outfit[], outfit: Outfit): Outfit[] {
  return [outfit, ...list.filter((o) => o.id !== outfit.id)].slice(0, MAX_OUTFITS);
}

export type Shared = { look: Look; pieces: Pieces; got: SlotKey[]; name: string };

/**
 * The outfit as a URL fragment:
 * `v1~class~race~m|f~level~id.id...~ticks~name`, one id per slot in `SLOTS`
 * order (0 for empty), ticks as a bit per slot in base 36, and the name URL
 * encoded. Short enough to text.
 */
export function shareFragment(look: Look, pieces: Pieces, got: SlotKey[] = [], name = ""): string {
  const ids = SLOTS.map((s) => pieces[s.key]?.id ?? 0).join(".");
  const ticks = SLOTS.reduce((bits, s, i) => (got.includes(s.key) && pieces[s.key] ? bits | (1 << i) : bits), 0);
  return [
    "v1",
    look.classId,
    look.raceId,
    look.gender === "female" ? "f" : "m",
    look.level,
    ids,
    ticks.toString(36),
    encodeURIComponent(name.trim().slice(0, 60)),
  ].join("~");
}

export function readShareFragment(fragment: string): Shared | null {
  const parts = fragment.replace(/^#/, "").split("~");
  if (parts.length !== 8 || parts[0] !== "v1") return null;
  const look = readLook({
    classId: Number(parts[1]),
    raceId: Number(parts[2]),
    gender: parts[3] === "f" ? "female" : parts[3] === "m" ? "male" : null,
    level: Number(parts[4]),
  });
  if (!look || !raceById(look.raceId)) return null;
  const ids = parts[5].split(".");
  if (ids.length !== SLOTS.length) return null;
  const pieces: Pieces = {};
  SLOTS.forEach((s, i) => {
    const n = Number(ids[i]);
    if (Number.isInteger(n) && n > 0 && n <= 10_000_000) pieces[s.key] = { id: n };
  });
  const bits = /^[0-9a-z]{1,4}$/.test(parts[6]) ? parseInt(parts[6], 36) : 0;
  const got = SLOTS.filter((s, i) => bits & (1 << i) && pieces[s.key]).map((s) => s.key);
  let name = "";
  try {
    name = decodeURIComponent(parts[7]).slice(0, 60);
  } catch {
    // A mangled name is dropped, the outfit still opens.
  }
  return { look, pieces, got, name };
}

export type ListRow = { slot: string; name: string; where: string; got: boolean };

/** The punch list as plain text, for pasting into notes or a chat. */
export function listText(title: string, rows: ListRow[]): string {
  const lines = rows.map((r) => `${r.got ? "[x]" : "[ ]"} ${r.slot}: ${r.name}${r.where ? ` (${r.where})` : ""}`);
  return [title, ...lines].join("\n");
}

/** The last character looked up on this device, so the planner opens on them. */
export const LAST_CHARACTER_KEY = "transmog.character.v1";

/** `raceId` lets the 3D model start loading while the character is looked up. */
export type LastCharacter = { region: Region; name: string; surname: string; raceId?: number };

export function readLastCharacter(raw: string | null): LastCharacter | null {
  try {
    const o = JSON.parse(raw ?? "null") as Record<string, unknown> | null;
    if (!o || !isRegion(o.region) || typeof o.name !== "string" || typeof o.surname !== "string") return null;
    const name = o.name.slice(0, 12);
    const surname = o.surname.slice(0, 24);
    if (!name || !surname) return null;
    const last: LastCharacter = { region: o.region, name, surname };
    if (isInt(o.raceId, 999) && raceById(o.raceId)) last.raceId = o.raceId;
    return last;
  } catch {
    return null;
  }
}

/** Whether two sets of pieces hold the same item in every slot. */
export function samePieces(a: Pieces, b: Pieces): boolean {
  return SLOTS.every((s) => a[s.key]?.id === b[s.key]?.id);
}
