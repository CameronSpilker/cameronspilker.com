/**
 * Auction prices for the enchant finder's formulas: which item teaches each
 * enchant, and how to read a price for it out of Umbral Market's daily history
 * of one WoW Forever auction house. Pure, so it is tested without the network.
 */

const REGIONS = ["us", "eu"];

/**
 * Auction houses by realm type and faction (`/api/forever/v1/houses`). Both
 * regions use the same ids. The realm types are Umbral Market's own matching,
 * which it marks unconfirmed: Blizzard's data does not say.
 */
const HOUSES: Record<string, Record<string, number>> = {
  pvp: { alliance: 110, horde: 113 },
  pve: { alliance: 111, horde: 114 },
  rp: { alliance: 119, horde: 120 },
  rppvp: { alliance: 123, horde: 124 },
};

/** Where to ask for one auction house's daily history. Null for one that does not exist. */
export function historyUrl(region: string, realm: string, faction: string): string | null {
  const factions = Object.hasOwn(HOUSES, realm) ? HOUSES[realm] : {};
  if (!REGIONS.includes(region) || !Object.hasOwn(factions, faction)) return null;
  return `https://umbralmarket.com/api/forever/v1/history?region=${region}&house=${factions[faction]}`;
}

/**
 * The formula's item id for each enchant that can drop or be bought with gold,
 * keyed `slot|name` as in public/enchant-finder.html. The rest are taught by
 * trainers or bind on pickup, so they never reach the auction house.
 */
export const FORMULAS: Record<string, number> = {
  "Chest|Minor Intellect": 6342,
  "Chest|Lesser Intellect": 6346,
  "Bracer|Minor Strength": 6347,
  "Bracer|Minor Intellect": 249474,
  "Bracer|Minor Spirit": 6344,
  "Gloves|Fishing": 11152,
  "Gloves|Herbalism": 11151,
  "Gloves|Mining": 11150,
  "Gloves|Skinning": 11166,
  "Boots|Minor Agility": 6377,
  "Weapon|Lesser Beastslayer": 11164,
  "Weapon|Minor Beastslayer": 6348,
  "Weapon|Lesser Elemental Slayer": 11165,
  "Chest|Major Stamina": 16221,
  "Chest|Major Intellect": 16242,
  "Chest|Greater Stats": 16253,
  "Bracer|Minor Healing Power": 249475,
  "Bracer|Superior Strength": 16246,
  "Bracer|Lesser Strength": 11101,
  "Bracer|Superior Agility": 249524,
  "Bracer|Greater Agility": 249514,
  "Bracer|Agility": 249488,
  "Bracer|Superior Stamina": 16251,
  "Bracer|Greater Stamina": 11225,
  "Bracer|Greater Intellect": 16214,
  "Bracer|Superior Spirit": 16218,
  "Bracer|Greater Spirit": 11204,
  "Bracer|Lesser Spirit": 6375,
  "Bracer|Deflection": 11223,
  "Bracer|Lesser Deflection": 11163,
  "Cloak|Superior Defense": 16224,
  "Cloak|Lesser Agility": 11206,
  "Cloak|Minor Agility": 11039,
  "Cloak|Greater Resistance": 16216,
  "Cloak|Lesser Shadow Resistance": 11098,
  "Gloves|Greater Strength": 16244,
  "Gloves|Greater Agility": 16219,
  "Gloves|Riding Skill": 11226,
  "Gloves|Advanced Mining": 11203,
  "Gloves|Advanced Herbalism": 11205,
  "Boots|Greater Agility": 16245,
  "Boots|Greater Stamina": 16215,
  "Boots|Spirit": 16220,
  "Boots|Lesser Spirit": 11167,
  "Shield|Greater Stamina": 16217,
  "Shield|Stamina": 11202,
  "Shield|Superior Spirit": 16222,
  "Shield|Lesser Block": 11168,
  "Shield|Frost Resistance": 11224,
  "Shield|Lesser Protection": 11081,
  "Weapon|Superior Striking": 16250,
  "Weapon|Crusader": 16252,
  "Weapon|Lifestealing": 16254,
  "Weapon|Unholy Weapon": 16248,
  "Weapon|Icy Chill": 16223,
  "Weapon|Fiery Weapon": 11207,
  "Weapon|Demonslaying": 11208,
  "Weapon|Winter's Might": 17725,
  "2H weapon|Strength": 249523,
  "2H weapon|Lesser Strength": 249513,
  "2H weapon|Lesser Agility": 249511,
  "2H weapon|Major Intellect": 16249,
  "2H weapon|Lesser Intellect": 6349,
  "2H weapon|Major Spirit": 16255,
  "2H weapon|Lesser Spirit": 11038,
  "2H weapon|Superior Impact": 16247,
};

/** Item id, today's lowest buyout and the one a week before, in copper. Null when none was for sale. */
export type Price = [id: number, now: number | null, week: number | null];
export type Prices = { day: number; prices: Record<string, Price> };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const positive = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

/** Null when the answer is not the shape its docs describe, so the page keeps its own prices. */
export function readPrices(body: unknown): Prices | null {
  if (!isRecord(body) || !Array.isArray(body.days) || !Array.isArray(body.fields) || !isRecord(body.items)) return null;
  const days: unknown[] = body.days;
  const lowest = body.fields.indexOf("minp");
  const last = days.length - 1;
  const day = positive(days[last]);
  if (lowest < 0 || day === null) return null;
  // By date rather than by counting back, in case a day is missing.
  const weekAt = days.indexOf(day - 7 * 86_400);

  const items = body.items;
  const at = (id: number, i: number) => {
    const row = items[id];
    const values = Array.isArray(row) && i >= 0 ? row[i] : null;
    return Array.isArray(values) ? positive(values[lowest]) : null;
  };
  const prices: Record<string, Price> = {};
  for (const [key, id] of Object.entries(FORMULAS)) prices[key] = [id, at(id, last), at(id, weekAt)];
  // Not one formula for sale means something is wrong with the feed, not the market.
  if (!Object.values(prices).some((p) => p[1] !== null)) return null;
  return { day, prices };
}
