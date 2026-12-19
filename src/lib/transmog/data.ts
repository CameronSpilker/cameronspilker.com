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
};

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

/**
 * What a slot can hold for a class. Most slots are one query; the off hand can
 * be a shield, a held frill or a second weapon, which are different item
 * classes, so it can need up to three.
 */
export function queriesFor(slot: SlotKey, cls: ClassInfo, level: number): ItemQuery[] {
  const armor = (types: string[]): ItemQuery[] => [
    { itemClass: 4, subclasses: [armorAt(cls, level), ARMOR.cosmetic], inventoryTypes: types },
  ];
  switch (slot) {
    case "head":
      return armor(["HEAD"]);
    case "shoulder":
      return armor(["SHOULDER"]);
    case "chest":
      return armor(["CHEST", "ROBE"]);
    case "wrist":
      return armor(["WRIST"]);
    case "hands":
      return armor(["HAND"]);
    case "waist":
      return armor(["WAIST"]);
    case "legs":
      return armor(["LEGS"]);
    case "feet":
      return armor(["FEET"]);
    case "back":
      return [{ itemClass: 4, inventoryTypes: ["CLOAK"] }];
    case "shirt":
      return [{ itemClass: 4, inventoryTypes: ["BODY"] }];
    case "tabard":
      return [{ itemClass: 4, inventoryTypes: ["TABARD"] }];
    case "mainHand":
      return [
        {
          itemClass: 2,
          subclasses: cls.weapons.filter((w) => !RANGED_WEAPONS.includes(w)),
          inventoryTypes: ["WEAPON", "TWOHWEAPON", "WEAPONMAINHAND"],
        },
      ];
    case "ranged": {
      const subclasses = cls.weapons.filter((w) => RANGED_WEAPONS.includes(w));
      return subclasses.length
        ? [{ itemClass: 2, subclasses, inventoryTypes: ["RANGED", "RANGEDRIGHT", "THROWN"] }]
        : [];
    }
    case "offHand": {
      const out: ItemQuery[] = [];
      if (cls.shield) out.push({ itemClass: 4, subclasses: [ARMOR.shield], inventoryTypes: ["SHIELD"] });
      if (cls.holdable) out.push({ itemClass: 4, inventoryTypes: ["HOLDABLE"] });
      if (cls.dualWield) {
        const subclasses = cls.weapons.filter((w) => ONE_HANDED.includes(w));
        if (subclasses.length) out.push({ itemClass: 2, subclasses, inventoryTypes: ["WEAPON", "WEAPONOFFHAND"] });
      }
      return out;
    }
  }
}
