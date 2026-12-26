/**
 * The game facts the planner needs: classes, races, the slots that take a
 * look, and what each class can wear. Ids are Blizzard's, so they line up with
 * the Game Data API and with Wowhead.
 *
 * Pure data and lookups, no fetching, so it can be tested with `node --test`.
 */

export type SlotKey =
  | "head"
  | "shoulder"
  | "back"
  | "chest"
  | "shirt"
  | "tabard"
  | "wrist"
  | "hands"
  | "waist"
  | "legs"
  | "feet"
  | "mainHand"
  | "offHand"
  | "ranged";

export type Slot = {
  key: SlotKey;
  label: string;
  /** `slot.type` in the character equipment API. */
  blizzard: string;
};

/**
 * The slots that show on a character. The first thirteen are in Wowhead's
 * dressing room order, which the 3D link writes in exactly this sequence;
 * Classic's ranged slot comes last and Wowhead's link has no place for it.
 */
export const SLOTS: readonly Slot[] = [
  { key: "head", label: "Head", blizzard: "HEAD" },
  { key: "shoulder", label: "Shoulders", blizzard: "SHOULDER" },
  { key: "back", label: "Back", blizzard: "BACK" },
  { key: "chest", label: "Chest", blizzard: "CHEST" },
  { key: "shirt", label: "Shirt", blizzard: "SHIRT" },
  { key: "tabard", label: "Tabard", blizzard: "TABARD" },
  { key: "wrist", label: "Wrists", blizzard: "WRIST" },
  { key: "hands", label: "Hands", blizzard: "HANDS" },
  { key: "waist", label: "Waist", blizzard: "WAIST" },
  { key: "legs", label: "Legs", blizzard: "LEGS" },
  { key: "feet", label: "Feet", blizzard: "FEET" },
  { key: "mainHand", label: "Main hand", blizzard: "MAIN_HAND" },
  { key: "offHand", label: "Off hand", blizzard: "OFF_HAND" },
  { key: "ranged", label: "Ranged", blizzard: "RANGED" },
];

/** The slots Wowhead's dressing room link carries, in its order. */
export const DRESSING_SLOTS: readonly Slot[] = SLOTS.slice(0, 13);

export const SLOT_KEYS: readonly SlotKey[] = SLOTS.map((s) => s.key);

export function isSlotKey(value: unknown): value is SlotKey {
  return typeof value === "string" && (SLOT_KEYS as readonly string[]).includes(value);
}

export function slotByBlizzard(type: string): Slot | undefined {
  return SLOTS.find((s) => s.blizzard === type);
}

/** Armor item subclasses. 5 is Cosmetic, which any class can wear. */
export const ARMOR = { misc: 0, cloth: 1, leather: 2, mail: 3, plate: 4, cosmetic: 5, shield: 6 } as const;

/** Weapon item subclasses. */
export const WEAPON = {
  axe1h: 0,
  axe2h: 1,
  bow: 2,
  gun: 3,
  mace1h: 4,
  mace2h: 5,
  polearm: 6,
  sword1h: 7,
  sword2h: 8,
  warglaive: 9,
  staff: 10,
  fist: 13,
  dagger: 15,
  thrown: 16,
  crossbow: 18,
  wand: 19,
} as const;

/** Weapons that go in the ranged slot rather than a hand. */
const RANGED_WEAPONS: readonly number[] = [WEAPON.bow, WEAPON.gun, WEAPON.thrown, WEAPON.crossbow, WEAPON.wand];

/** Weapons that fit in one hand, so can go in the off hand of a dual wielder. */
const ONE_HANDED: readonly number[] = [
  WEAPON.axe1h,
  WEAPON.mace1h,
  WEAPON.sword1h,
  WEAPON.warglaive,
  WEAPON.fist,
  WEAPON.dagger,
];

export type ClassInfo = {
  id: number;
  name: string;
  /** Armor before level 40, and from 40 on. Classic's hunters and shamans move up to mail, warriors and paladins to plate. */
  armor: readonly [number, number];
  weapons: readonly number[];
  shield: boolean;
  /** Can hold an off-hand frill (a book, an orb, a torch). */
  holdable: boolean;
  dualWield: boolean;
};

const W = WEAPON;
const A = ARMOR;

/**
 * The nine classes of WoW Classic, which is what WoW Forever plays: no Death
 * Knights, Monks, Demon Hunters or Evokers, and only warriors, rogues and
 * hunters can wield two weapons.
 */
export const CLASSES: readonly ClassInfo[] = [
  {
    id: 1,
    name: "Warrior",
    armor: [A.mail, A.plate],
    weapons: [W.axe1h, W.axe2h, W.mace1h, W.mace2h, W.sword1h, W.sword2h, W.polearm, W.staff, W.fist, W.dagger, W.bow, W.gun, W.crossbow, W.thrown],
    shield: true,
    holdable: false,
    dualWield: true,
  },
  {
    id: 2,
    name: "Paladin",
    armor: [A.mail, A.plate],
    weapons: [W.axe1h, W.axe2h, W.mace1h, W.mace2h, W.sword1h, W.sword2h, W.polearm],
    shield: true,
    holdable: true,
    dualWield: false,
  },
  {
    id: 3,
    name: "Hunter",
    armor: [A.leather, A.mail],
    weapons: [W.axe1h, W.axe2h, W.sword1h, W.sword2h, W.polearm, W.staff, W.fist, W.dagger, W.bow, W.gun, W.crossbow],
    shield: false,
    holdable: false,
    dualWield: true,
  },
  {
    id: 4,
    name: "Rogue",
    armor: [A.leather, A.leather],
    weapons: [W.mace1h, W.sword1h, W.fist, W.dagger, W.bow, W.gun, W.crossbow, W.thrown],
    shield: false,
    holdable: false,
    dualWield: true,
  },
  {
    id: 5,
    name: "Priest",
    armor: [A.cloth, A.cloth],
    weapons: [W.mace1h, W.staff, W.dagger, W.wand],
    shield: false,
    holdable: true,
    dualWield: false,
  },
  {
    id: 7,
    name: "Shaman",
    armor: [A.leather, A.mail],
    weapons: [W.axe1h, W.axe2h, W.mace1h, W.mace2h, W.staff, W.fist, W.dagger],
    shield: true,
    holdable: true,
    dualWield: false,
  },
  {
    id: 8,
    name: "Mage",
    armor: [A.cloth, A.cloth],
    weapons: [W.sword1h, W.staff, W.dagger, W.wand],
    shield: false,
    holdable: true,
    dualWield: false,
  },
  {
    id: 9,
    name: "Warlock",
    armor: [A.cloth, A.cloth],
    weapons: [W.sword1h, W.staff, W.dagger, W.wand],
    shield: false,
    holdable: true,
    dualWield: false,
  },
  {
    id: 11,
    name: "Druid",
    armor: [A.leather, A.leather],
    weapons: [W.mace1h, W.mace2h, W.staff, W.fist, W.dagger],
    shield: false,
    holdable: true,
    dualWield: false,
  },
];

export function classById(id: number): ClassInfo | undefined {
  return CLASSES.find((c) => c.id === id);
}

/** The armor type a class wears at a level. */
export function armorAt(cls: ClassInfo, level: number): number {
  return level >= 40 ? cls.armor[1] : cls.armor[0];
}

export const ARMOR_NAMES: Record<number, string> = {
  [ARMOR.cloth]: "Cloth",
  [ARMOR.leather]: "Leather",
  [ARMOR.mail]: "Mail",
  [ARMOR.plate]: "Plate",
  [ARMOR.cosmetic]: "Cosmetic",
};

export const WEAPON_NAMES: Record<number, string> = {
  [WEAPON.axe1h]: "One-hand axes",
  [WEAPON.axe2h]: "Two-hand axes",
  [WEAPON.bow]: "Bows",
  [WEAPON.gun]: "Guns",
  [WEAPON.mace1h]: "One-hand maces",
  [WEAPON.mace2h]: "Two-hand maces",
  [WEAPON.polearm]: "Polearms",
  [WEAPON.sword1h]: "One-hand swords",
  [WEAPON.sword2h]: "Two-hand swords",
  [WEAPON.warglaive]: "Warglaives",
  [WEAPON.staff]: "Staves",
  [WEAPON.fist]: "Fist weapons",
  [WEAPON.dagger]: "Daggers",
  [WEAPON.thrown]: "Thrown",
  [WEAPON.crossbow]: "Crossbows",
  [WEAPON.wand]: "Wands",
};

/** The game's class colours, as the character screen and chat use them. */
export const CLASS_COLORS: Record<number, string> = {
  1: "#c69b6d",
  2: "#f48cba",
  3: "#aad372",
  4: "#fff468",
  5: "#ffffff",
  7: "#0070dd",
  8: "#3fc7eb",
  9: "#8788ee",
  11: "#ff7c0a",
};

/** Item quality colours, as the game draws names and icon edges. */
export const QUALITY_COLORS: Record<string, string> = {
  POOR: "#9d9d9d",
  COMMON: "#ffffff",
  UNCOMMON: "#1eff00",
  RARE: "#0070dd",
  EPIC: "#a335ee",
  LEGENDARY: "#ff8000",
  ARTIFACT: "#e6cc80",
  HEIRLOOM: "#00ccff",
};

/**
 * The character pane's layout: armor down the left and right of the model,
 * weapons along the bottom, in the game's order. The jewellery slots (neck,
 * rings, trinkets) have no look, so they are left out.
 */
export const PAPER_DOLL: { left: readonly SlotKey[]; right: readonly SlotKey[]; bottom: readonly SlotKey[] } = {
  left: ["head", "shoulder", "back", "chest", "shirt", "tabard", "wrist"],
  right: ["hands", "waist", "legs", "feet"],
  bottom: ["mainHand", "offHand", "ranged"],
};

/** Where an item's inventory type goes on the character, for armor sets. */
export function slotForInventoryType(type: string): SlotKey | undefined {
  const map: Record<string, SlotKey> = {
    HEAD: "head",
    SHOULDER: "shoulder",
    CLOAK: "back",
    CHEST: "chest",
    ROBE: "chest",
    BODY: "shirt",
    TABARD: "tabard",
    WRIST: "wrist",
    HAND: "hands",
    WAIST: "waist",
    LEGS: "legs",
    FEET: "feet",
  };
  return map[type];
}

export type RaceInfo = { id: number; name: string };

/** The eight races of WoW Classic, Alliance then Horde. */
export const RACES: readonly RaceInfo[] = [
  { id: 1, name: "Human" },
  { id: 3, name: "Dwarf" },
  { id: 4, name: "Night Elf" },
  { id: 7, name: "Gnome" },
  { id: 2, name: "Orc" },
  { id: 5, name: "Undead" },
  { id: 6, name: "Tauren" },
  { id: 8, name: "Troll" },
];

export function raceById(id: number): RaceInfo | undefined {
  return RACES.find((r) => r.id === id);
}

export type Gender = "male" | "female";

export const MAX_LEVEL = 60;

/** WoW Forever runs in the Americas and Europe. */
export const REGIONS = ["us", "eu"] as const;
export type Region = (typeof REGIONS)[number];

export function isRegion(value: unknown): value is Region {
  return typeof value === "string" && (REGIONS as readonly string[]).includes(value);
}

/** One search the Blizzard item search should run. Values are joined with `||`. */
export type ItemQuery = {
  itemClass: number;
  subclasses?: readonly number[];
  inventoryTypes: readonly string[];
};

/** One kind of thing a slot can hold, which is one Blizzard search: plate helms, daggers, shields. */
export type Kind = { key: string; label: string; query: ItemQuery };

/** Armor types a class can wear at a level: everything from cloth up to its best. */
export function wearableArmor(cls: ClassInfo, level: number): number[] {
  const best = armorAt(cls, level);
  return [ARMOR.cloth, ARMOR.leather, ARMOR.mail, ARMOR.plate].filter((t) => t <= best);
}

const ARMOR_TYPES: Partial<Record<SlotKey, string[]>> = {
  head: ["HEAD"],
  shoulder: ["SHOULDER"],
  chest: ["CHEST", "ROBE"],
  wrist: ["WRIST"],
  hands: ["HAND"],
  waist: ["WAIST"],
  legs: ["LEGS"],
  feet: ["FEET"],
};

/**
 * Every kind of thing a class could put in a slot at a level, and which of
 * them the picker starts on. Armor starts on the best type the class wears
 * (plate for a paladin from 40, mail before), with the lighter types and
 * cosmetics a tap away. Weapons and the off hand start on everything usable.
 */
export function kindsFor(slot: SlotKey, cls: ClassInfo, level: number): { kinds: Kind[]; defaults: string[] } {
  const armorTypes = ARMOR_TYPES[slot];
  if (armorTypes) {
    const kinds: Kind[] = [...wearableArmor(cls, level).reverse(), ARMOR.cosmetic].map((t) => ({
      key: `a${t}`,
      label: ARMOR_NAMES[t],
      query: { itemClass: 4, subclasses: [t], inventoryTypes: armorTypes },
    }));
    return { kinds, defaults: [`a${armorAt(cls, level)}`] };
  }
  const single = (label: string, inventoryTypes: string[]): { kinds: Kind[]; defaults: string[] } => ({
    kinds: [{ key: "all", label, query: { itemClass: 4, inventoryTypes } }],
    defaults: ["all"],
  });
  const weapons = (list: readonly number[], inventoryTypes: string[]): Kind[] =>
    list.map((w) => ({ key: `w${w}`, label: WEAPON_NAMES[w], query: { itemClass: 2, subclasses: [w], inventoryTypes } }));
  const all = (kinds: Kind[]) => ({ kinds, defaults: kinds.map((k) => k.key) });

  switch (slot) {
    case "back":
      return single("Cloaks", ["CLOAK"]);
    case "shirt":
      return single("Shirts", ["BODY"]);
    case "tabard":
      return single("Tabards", ["TABARD"]);
    case "mainHand":
      return all(weapons(cls.weapons.filter((w) => !RANGED_WEAPONS.includes(w)), ["WEAPON", "TWOHWEAPON", "WEAPONMAINHAND"]));
    case "ranged":
      return all(weapons(cls.weapons.filter((w) => RANGED_WEAPONS.includes(w)), ["RANGED", "RANGEDRIGHT", "THROWN"]));
    case "offHand": {
      const kinds: Kind[] = [];
      if (cls.shield) kinds.push({ key: "shield", label: "Shields", query: { itemClass: 4, subclasses: [ARMOR.shield], inventoryTypes: ["SHIELD"] } });
      if (cls.holdable) kinds.push({ key: "held", label: "Held in off hand", query: { itemClass: 4, inventoryTypes: ["HOLDABLE"] } });
      if (cls.dualWield) kinds.push(...weapons(cls.weapons.filter((w) => ONE_HANDED.includes(w)), ["WEAPON", "WEAPONOFFHAND"]));
      return all(kinds);
    }
    default:
      return { kinds: [], defaults: [] };
  }
}

/**
 * One kind by its key alone. A kind asks Blizzard the same thing whichever
 * class or level is looking, so its list can be cached once for everyone.
 */
export function kindFor(slot: SlotKey, key: string): Kind | undefined {
  for (const cls of CLASSES) {
    const kind = kindsFor(slot, cls, MAX_LEVEL).kinds.find((k) => k.key === key);
    if (kind) return kind;
  }
  return undefined;
}
