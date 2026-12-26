/**
 * Links into Wowhead, so the 3D view and each item's sources live there rather
 * than being rebuilt here.
 *
 * Wowhead has no WoW Forever site, so these go to its main one, which has the
 * Classic items too and draws them with the modern models Forever uses.
 *
 * Wowhead does not document its dressing room links. The format below is the
 * one the Narcissus add-on writes for its "Wowhead link" export (version 9 of
 * Wowhead's hash): race, gender and class, a default face, then the thirteen
 * visible slots in order, each an item id and a bonus id. Numbers are base 58
 * in Wowhead's own alphabet; 8 separates fields and 7 starts a run of empty
 * ones, which is why neither digit is in the alphabet.
 */

import { DRESSING_SLOTS, type Gender, type SlotKey } from "./data.ts";

export const ALPHABET = "0zMcmVokRsaqbdrfwihuGINALpTjnyxtgevElBCDFHJKOPQSUWXYZ123456";
/**
 * Numbers are base 58 even though the alphabet has 59 letters: the last one
 * only appears in single letter fields, as both Narcissus and wow.export read it.
 */
const BASE = 58;
const DELIMITER = "8";
/** Two empty fields (an item and its bonus), compressed: 7 then the count. */
const EMPTY_SLOT = "7" + ALPHABET[2];
/** Spec 0, level 100 and an all default face, as Narcissus writes it. */
const DEFAULT_LOOK = "0zJ89b";

export function encode(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`cannot encode ${n}`);
  if (n === 0) return ALPHABET[0];
  let out = "";
  while (n > 0) {
    out = ALPHABET[n % BASE] + out;
    n = Math.floor(n / BASE);
  }
  return out;
}

export function decode(s: string): number {
  let n = 0;
  for (const ch of s) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return NaN;
    n = n * BASE + v;
  }
  return n;
}

export type DressingRoom = {
  raceId: number;
  classId: number;
  gender: Gender;
  items: Partial<Record<SlotKey, number>>;
};

export function dressingRoomUrl(d: DressingRoom): string {
  const head =
    "s" +
    (ALPHABET[d.raceId] ?? ALPHABET[1]) +
    ALPHABET[d.gender === "female" ? 1 : 0] +
    (ALPHABET[d.classId] ?? ALPHABET[1]) +
    DEFAULT_LOOK +
    DELIMITER;

  let body = "";
  DRESSING_SLOTS.forEach((slot, i) => {
    const id = d.items[slot.key];
    if (!id) {
      body += EMPTY_SLOT;
      return;
    }
    let seg = encode(id);
    // Narcissus marks a short id with its slot number so it is not read as a run.
    if (seg.length < 3) seg = "7" + String(i + 1) + seg;
    body += seg + DELIMITER + encode(0) + DELIMITER;
  });

  return `https://www.wowhead.com/dressing-room#${head}${body}`;
}

export function itemUrl(id: number): string {
  return `https://www.wowhead.com/item=${id}`;
}
