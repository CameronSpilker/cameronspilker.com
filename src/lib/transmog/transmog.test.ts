/**
 * Run with `npm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLASSES, SLOTS, classById, queriesFor } from "./data.ts";
import { characterName, isRealmSlug, itemSearchParams, positiveInt, realmSlug, searchText } from "./query.ts";
import { ALPHABET, decode, dressingRoomUrl, encode } from "./wowhead.ts";
import { listText, parseOutfits, readShareFragment, shareFragment, upsertOutfit, type Outfit } from "./outfits.ts";
import { readCharacter, readItem, readRender, readSearch } from "./blizzard.ts";

test("every class has an armor type, weapons, and something for each slot but maybe the off hand", () => {
  assert.equal(CLASSES.length, 13);
  for (const cls of CLASSES) {
    assert.ok([1, 2, 3, 4].includes(cls.armor), cls.name);
    assert.ok(cls.weapons.length > 0, cls.name);
    for (const s of SLOTS) {
      if (s.key === "offHand") continue;
      assert.ok(queriesFor(s.key, cls).length > 0, `${cls.name} ${s.key}`);
    }
  }
});

test("armor slots ask for the class's armor or cosmetic only", () => {
  const [q] = queriesFor("chest", classById(8)!);
  assert.deepEqual(q.subclasses, [1, 5]);
  assert.deepEqual(q.inventoryTypes, ["CHEST", "ROBE"]);
  assert.equal(queriesFor("back", classById(1)!)[0].subclasses, undefined);
});

test("the off hand follows the class: shields, frills, second weapons", () => {
  const kinds = (id: number) => queriesFor("offHand", classById(id)!).map((q) => q.inventoryTypes[0]);
  assert.deepEqual(kinds(1), ["SHIELD", "WEAPON"]); // warrior
  assert.deepEqual(kinds(8), ["HOLDABLE"]); // mage
  assert.deepEqual(kinds(4), ["WEAPON"]); // rogue
  assert.deepEqual(kinds(7), ["SHIELD", "HOLDABLE", "WEAPON"]); // shaman
  const rogue = queriesFor("offHand", classById(4)!)[0];
  assert.ok(!rogue.subclasses!.includes(8), "no two handed swords in the off hand");
});

test("search params join choices with || and cap the level", () => {
  const p = itemSearchParams(queriesFor("legs", classById(1)!)[0], { level: 500, text: "dread", page: 2 });
  assert.equal(p.get("item_class.id"), "4");
  assert.equal(p.get("item_subclass.id"), "4||5");
  assert.equal(p.get("inventory_type.type"), "LEGS");
  assert.equal(p.get("required_level"), "[0,90]");
  assert.equal(p.get("name.en_US"), "dread");
  assert.equal(p.get("_page"), "2");
});

test("realms and names are cleaned to what Blizzard accepts", () => {
  assert.equal(realmSlug("Area 52"), "area-52");
  assert.equal(realmSlug(" Mal'Ganis "), "malganis");
  assert.equal(realmSlug("Quel'Thalas"), "quelthalas");
  assert.ok(isRealmSlug("area-52"));
  assert.ok(!isRealmSlug("../token"));
  assert.equal(characterName(" Thrall "), "thrall");
  assert.equal(characterName("Æsir"), "æsir");
  assert.equal(characterName("a"), null);
  assert.equal(characterName("bad/name"), null);
  assert.equal(positiveInt("12"), 12);
  assert.equal(positiveInt("-1"), null);
  assert.equal(positiveInt("1e3"), null);
  assert.equal(searchText("  helm&of <x> "), "helm of x");
});

test("Wowhead numbers are base 58 with no 7, 8 or 9", () => {
  assert.equal(ALPHABET.length, 59);
  assert.ok(!/[789]/.test(ALPHABET));
  for (const n of [0, 1, 57, 58, 3363, 3364, 19019, 212345]) assert.equal(decode(encode(n)), n);
  assert.equal(encode(58), "z0");
  assert.equal(encode(57), "5");
});

test("a dressing room link writes every slot in order, empties as runs", () => {
  const url = dressingRoomUrl({ raceId: 1, classId: 1, gender: "male", items: {} });
  assert.equal(url, "https://www.wowhead.com/dressing-room#sz0z0zJ89b8" + "7M".repeat(13));

  const head = 19019;
  const withHead = dressingRoomUrl({ raceId: 10, classId: 8, gender: "female", items: { head } });
  const hash = withHead.split("#")[1];
  assert.ok(hash.startsWith(`s${ALPHABET[10]}${ALPHABET[1]}${ALPHABET[8]}0zJ89b8`));
  assert.ok(hash.endsWith(`${encode(head)}808${"7M".repeat(12)}`));
});

test("races that do not fit one character fall back to one that does", () => {
  const url = dressingRoomUrl({ raceId: 70, classId: 13, gender: "male", items: {} });
  assert.ok(url.includes(`#s${ALPHABET[52]}`));
});

const look = { classId: 7, raceId: 6, gender: "female" as const, level: 80 };

test("a share fragment round trips and rejects junk", () => {
  const frag = shareFragment(look, { head: { id: 1234, name: "x" }, offHand: { id: 99 } });
  assert.equal(frag, "v1~7~6~f~80~1234.0.0.0.0.0.0.0.0.0.0.0.99");
  const back = readShareFragment("#" + frag)!;
  assert.deepEqual(back.look, look);
  assert.deepEqual(back.pieces, { head: { id: 1234 }, offHand: { id: 99 } });
  assert.equal(readShareFragment("#v1~99~6~f~80~0"), null);
  assert.equal(readShareFragment("#hello"), null);
});

test("saved outfits survive bad storage and keep the newest first", () => {
  assert.deepEqual(parseOutfits("not json"), []);
  assert.deepEqual(parseOutfits('{"a":1}'), []);
  const o: Outfit = { id: "a", name: "Red", savedAt: 1, look, pieces: { head: { id: 5, icon: "javascript:1" } }, got: ["head"] };
  const [read] = parseOutfits(JSON.stringify([o, { id: 3 }]));
  assert.equal(read.name, "Red");
  assert.equal(read.pieces.head?.icon, undefined, "icons only from Blizzard's render host");
  const list = upsertOutfit([o, { ...o, id: "b" }], { ...o, name: "Blue" });
  assert.deepEqual(list.map((x) => `${x.id}${x.name}`), ["aBlue", "bRed"]);
});

test("the punch list copies as plain text", () => {
  assert.equal(
    listText("Red", [
      { slot: "Head", name: "Hat", where: "Drops from A, B", got: true },
      { slot: "Legs", name: "Pants", where: "", got: false },
    ]),
    "Red\n[x] Head: Hat (Drops from A, B)\n[ ] Legs: Pants",
  );
});

test("a character reads its transmog over its real gear", () => {
  const c = readCharacter(
    {
      name: "Thrall",
      level: 80,
      realm: { name: "Area 52" },
      character_class: { id: 7, name: "Shaman" },
      race: { id: 2, name: "Orc" },
      gender: { type: "MALE" },
    },
    {
      equipped_items: [
        { slot: { type: "HEAD" }, item: { id: 1 }, name: "Real Hat", transmog: { item: { id: 2, name: "Mog Hat" } } },
        { slot: { type: "NECK" }, item: { id: 3 }, name: "Necklace" },
        { slot: { type: "FEET" }, item: { id: 4 }, name: "Boots" },
      ],
    },
  )!;
  assert.equal(c.gender, "male");
  assert.deepEqual(c.wearing, [
    { slot: "head", id: 2, name: "Mog Hat" },
    { slot: "feet", id: 4, name: "Boots" },
  ]);
  assert.equal(readCharacter({}, {}), null);
  assert.equal(readRender({ assets: [{ key: "inset", value: "i" }, { key: "main-raw", value: "m" }] }), "m");
});

test("search results drop grey items and missing names", () => {
  const page = readSearch({
    pageCount: 3,
    results: [
      { data: { id: 1, name: { en_US: "Hat" }, required_level: 10, item_subclass: { name: { en_US: "Plate" } }, quality: { type: "RARE" } } },
      { data: { id: 2, name: { en_US: "Junk" }, quality: { type: "POOR" } } },
      { data: { id: 3 } },
    ],
  });
  assert.deepEqual(page, { pageCount: 3, items: [{ id: 1, name: "Hat", requiredLevel: 10, kind: "Plate", quality: "RARE" }] });
});

test("a source is a boss first, the auction house for bind on equip, else unknown", () => {
  const item = { id: 9, name: "Hat", preview_item: { binding: { type: "ON_EQUIP" } } };
  assert.deepEqual(readItem(item, [{ boss: "Onyxia", instance: "Onyxia's Lair" }, { boss: "B", instance: "C" }])?.source, {
    kind: "drop",
    boss: "Onyxia",
    instance: "Onyxia's Lair",
    more: 1,
  });
  assert.deepEqual(readItem(item, [])?.source, { kind: "auction" });
  assert.deepEqual(readItem({ id: 9, name: "Hat" }, [])?.source, { kind: "unknown" });
});
