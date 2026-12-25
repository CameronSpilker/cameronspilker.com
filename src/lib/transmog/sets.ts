/**
 * Armor sets: Classic's named sets (dungeon sets, raid tiers, PvP gear,
 * crafted sets) as whole outfits to try on at once. Pure, so it is tested;
 * the server gathers the sets and their pieces once a week.
 */

import { ARMOR, slotForInventoryType, wearableArmor, MAX_LEVEL, type ClassInfo, type SlotKey } from "./data.ts";
import type { FoundItem } from "./blizzard.ts";
import { lookKey, maxLevelFor, type LevelCap } from "./browse.ts";

export type ArmorSet = {
  id: number;
  name: string;
  /** Classes the set is kept to, when it is a class's set. */
  classes?: number[];
  /** The pieces that have a look, one per slot. */
  pieces: FoundItem[];
};

/** A set's pieces by slot. Rings and trinkets have no look and are left off. */
export function setSlots(set: ArmorSet): Partial<Record<SlotKey, FoundItem>> {
  const out: Partial<Record<SlotKey, FoundItem>> = {};
  for (const p of set.pieces) {
    const slot = slotForInventoryType(p.type);
    if (slot && !out[slot]) out[slot] = p;
  }
  return out;
}

export const setLevel = (set: ArmorSet) => Math.max(0, ...set.pieces.map((p) => p.requiredLevel));

/**
 * Sets this character could wear: the class may use it, every armor piece is
 * a type the class wears, and the pieces fit the level cap. Closest to the
 * character's level first.
 */
export function setsFor(sets: ArmorSet[], cls: ClassInfo, level: number, cap: LevelCap): ArmorSet[] {
  const max = maxLevelFor(cap, level);
  const armor = new Set<number>([...wearableArmor(cls, cap === "any" ? MAX_LEVEL : Math.min(max, MAX_LEVEL)), ARMOR.cosmetic, ARMOR.misc]);
  return sets
    .filter((s) => Object.keys(setSlots(s)).length >= 2)
    .filter((s) => !s.classes || s.classes.includes(cls.id))
    .filter((s) => s.pieces.every((p) => p.itemClass !== 4 || p.subclass === undefined || armor.has(p.subclass)))
    .filter((s) => setLevel(s) <= max)
    .sort((a, b) => setLevel(b) - setLevel(a) || a.name.localeCompare(b.name));
}

/**
 * The set a worn piece belongs to, and that set's other pieces by slot. A
 * piece that only looks like the set's counts too, since the look is what
 * matters; a set with the very item comes first.
 */
export function goesWith(
  sets: ArmorSet[],
  slot: SlotKey,
  worn: { id: number; appearance?: number },
): { set: ArmorSet; rest: Partial<Record<SlotKey, FoundItem>> } | null {
  let alike: ArmorSet | null = null;
  let exact: ArmorSet | null = null;
  for (const set of sets) {
    const piece = setSlots(set)[slot];
    if (!piece) continue;
    if (piece.id === worn.id) {
      exact = set;
      break;
    }
    if (!alike && worn.appearance !== undefined && lookKey(piece) === worn.appearance) alike = set;
  }
  const set = exact ?? alike;
  if (!set) return null;
  const rest = setSlots(set);
  delete rest[slot];
  return { set, rest };
}
