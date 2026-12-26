/**
 * Run with `npm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLASSES, PAPER_DOLL, SLOTS, armorAt, classById, kindFor, kindsFor, slotForInventoryType, wearableArmor } from "./data.ts";
import { catalogParams, characterSlug, positiveInt, searchText } from "./query.ts";
import { DEFAULT_FILTERS, browse, groupLooks, lookIndex, lookKey, stepLook, readPrefs, toggle } from "./browse.ts";
import { goesWith, setSlots, setsFor, type ArmorSet } from "./sets.ts";
import { ALPHABET, decode, dressingRoomUrl, encode } from "./wowhead.ts";
import { readLastCharacter, listText, parseOutfits, readShareFragment, samePieces, shareFragment, upsertOutfit, type Outfit } from "./outfits.ts";
import { isCurrent, MAX_AGE, searchKey } from "./keep.ts";
import { isHidden, maleModel, modelCache, modelPath, readDisplay, viewerSlot } from "./model.ts";
import { readItemLook, iconSrc, isIconUrl, isRenderUrl, readCharacter, readClasses, readItem, readItemSet, readMediaSearch, readRender, readSearch, renderSrc, type FoundItem } from "./blizzard.ts";

test("Classic's nine classes, each with gear for every slot but maybe off hand and ranged", () => {
  assert.equal(CLASSES.length, 9);
  assert.equal(classById(6), undefined, "no Death Knights in Forever");
  for (const cls of CLASSES) {
    assert.ok(cls.armor.every((a) => [1, 2, 3, 4].includes(a)), cls.name);
    for (const s of SLOTS) {
      if (s.key === "offHand" || s.key === "ranged") continue;
      assert.ok(kindsFor(s.key, cls, 60).kinds.length > 0, `${cls.name} ${s.key}`);
    }
  }
});

test("armor starts on the best type for the level, with lighter ones and cosmetics a tap away", () => {
  const paladin = classById(2)!;
  assert.equal(armorAt(paladin, 39), 3);
  assert.equal(armorAt(paladin, 40), 4);
  const at47 = kindsFor("head", paladin, 47);
  assert.deepEqual(at47.defaults, ["a4"], "plate from 40");
  assert.deepEqual(at47.kinds.map((k) => k.label), ["Plate", "Mail", "Leather", "Cloth", "Cosmetic"]);
  const at30 = kindsFor("head", paladin, 30);
  assert.deepEqual(at30.defaults, ["a3"], "mail before 40");
  assert.ok(!at30.kinds.some((k) => k.key === "a4"), "no plate before 40");
  assert.deepEqual(kindsFor("chest", classById(8)!, 60).kinds[0].query.inventoryTypes, ["CHEST", "ROBE"]);
  assert.deepEqual(wearableArmor(classById(4)!, 60), [1, 2], "rogues wear cloth and leather");
  assert.deepEqual(kindsFor("back", paladin, 60).defaults, ["all"]);
});

test("the off hand follows the class: shields, frills, second weapons", () => {
  const keys = (id: number) => kindsFor("offHand", classById(id)!, 60).kinds.map((k) => k.key);
  assert.deepEqual(keys(1).slice(0, 1), ["shield"]); // warrior: shields, then one-handers
  assert.ok(keys(1).includes("w7"));
  assert.deepEqual(keys(8), ["held"]); // mage
  assert.ok(!keys(4).includes("shield")); // rogue
  assert.deepEqual(keys(7), ["shield", "held"]); // shaman: no dual wield in Classic
  assert.ok(!keys(4).includes("w8"), "no two handed swords in the off hand");
});

test("bows, guns and wands go in the ranged slot, not the main hand", () => {
  const main = kindsFor("mainHand", classById(3)!, 60).kinds.map((k) => k.key);
  assert.ok(!main.includes("w2"));
  assert.deepEqual(kindsFor("ranged", classById(3)!, 60).kinds.map((k) => k.key), ["w2", "w3", "w18"]);
  assert.deepEqual(kindsFor("ranged", classById(5)!, 60).kinds.map((k) => k.label), ["Wands"]);
  assert.deepEqual(kindsFor("ranged", classById(2)!, 60).kinds, [], "paladins have no ranged weapon");
});

test("the paper doll puts every slot in the game's order, once", () => {
  const all = [...PAPER_DOLL.left, ...PAPER_DOLL.right, ...PAPER_DOLL.bottom];
  assert.equal(all.length, SLOTS.length);
  assert.equal(new Set(all).size, SLOTS.length);
  assert.deepEqual(PAPER_DOLL.left.slice(0, 3), ["head", "shoulder", "back"]);
  assert.equal(slotForInventoryType("ROBE"), "chest");
  assert.equal(slotForInventoryType("FINGER"), undefined);
});

test("a catalog asks for one kind at every level, a thousand at a time", () => {
  const p = catalogParams(kindsFor("legs", classById(1)!, 60).kinds[0].query);
  assert.equal(p.get("item_class.id"), "4");
  assert.equal(p.get("item_subclass.id"), "4");
  assert.equal(p.get("inventory_type.type"), "LEGS");
  assert.equal(p.get("required_level"), null);
  assert.equal(p.get("_pageSize"), "1000");
});

const item = (id: number, over: Partial<FoundItem> = {}): FoundItem => ({
  id,
  name: `Helm ${id}`,
  requiredLevel: 40,
  ilvl: 45,
  kind: "Plate",
  quality: "UNCOMMON",
  appearance: id,
  type: "HEAD",
  itemClass: 4,
  subclass: 4,
  ...over,
});

test("items that look alike are one look", () => {
  const looks = groupLooks([item(1, { appearance: 9, requiredLevel: 50 }), item(2, { appearance: 9, requiredLevel: 42 }), item(3)]);
  assert.equal(looks.length, 2);
  const shared = looks.find((l) => l.key === 9)!;
  assert.equal(shared.pick.id, 2);
  assert.deepEqual(shared.items.map((i) => i.id), [2, 1]);
  assert.equal(lookKey(item(4, { appearance: undefined })), -4);
});

test("browsing caps the level at two past yours by default, and hides what you hid", () => {
  const items = [item(1, { requiredLevel: 49 }), item(2, { requiredLevel: 50 }), item(3, { requiredLevel: 30 }), item(4, { requiredLevel: 45, quality: "EPIC" })];
  const none = { hidden: [], favourites: [] };
  assert.deepEqual(browse(items, 47, DEFAULT_FILTERS, none).looks.map((l) => l.key), [1, 4, 3], "closest to your level first");
  assert.deepEqual(browse(items, 47, { ...DEFAULT_FILTERS, cap: "now" }, none).looks.map((l) => l.key), [4, 3]);
  assert.equal(browse(items, 47, { ...DEFAULT_FILTERS, cap: "any" }, none).looks.length, 4);
  assert.deepEqual(browse(items, 47, { ...DEFAULT_FILTERS, qualities: ["EPIC"] }, none).looks.map((l) => l.key), [4]);
  const hid = browse(items, 47, DEFAULT_FILTERS, { hidden: [1], favourites: [3] });
  assert.deepEqual(hid.looks.map((l) => l.key), [3, 4], "favourites first, hidden gone");
  assert.equal(hid.hiddenCount, 1);
  assert.equal(browse(items, 47, { ...DEFAULT_FILTERS, showHidden: true }, { hidden: [1], favourites: [] }).looks.length, 3);
  assert.deepEqual(readPrefs('{"hidden":[1,"x",2.5],"favourites":[3]}'), { hidden: [1], favourites: [3] });
  assert.deepEqual(readPrefs("nope"), { hidden: [], favourites: [] });
  assert.deepEqual(toggle([1, 2], 1), [2]);
});

test("a look is worn from its easiest item, and the list says what the filters leave out", () => {
  const [look] = groupLooks([
    item(1, { appearance: 7, quality: "EPIC", requiredLevel: 30 }),
    item(2, { appearance: 7, quality: "RARE", requiredLevel: 40 }),
    item(3, { appearance: 7, quality: "UNCOMMON", requiredLevel: 45, ilvl: 50 }),
    item(4, { appearance: 7, quality: "UNCOMMON", requiredLevel: 45, ilvl: 48 }),
  ]);
  assert.deepEqual(look.items.map((i) => i.id), [4, 3, 2, 1], "plainest quality, then lowest level, then item level");
  assert.equal(look.pick.id, 4);

  const items = [item(1, { requiredLevel: 49, ilvl: 55 }), item(2, { requiredLevel: 52, ilvl: 57 }), item(3, { requiredLevel: 20, ilvl: 25, quality: "RARE" })];
  const none = { hidden: [], favourites: [] };
  const r = browse(items, 47, DEFAULT_FILTERS, none);
  assert.deepEqual([r.looks.length, r.total, r.aboveCap], [2, 3, 1]);
  const rare = browse(items, 47, { ...DEFAULT_FILTERS, qualities: ["RARE"] }, none);
  assert.deepEqual([rare.looks.length, rare.total, rare.aboveCap], [1, 3, 0]);
  assert.equal(browse(items, 47, { ...DEFAULT_FILTERS, cap: "any" }, none).aboveCap, 0);
  assert.deepEqual(browse(items, 47, { ...DEFAULT_FILTERS, cap: "any", sort: "ilvlUp" }, none).looks.map((l) => l.key), [3, 1, 2]);
  assert.deepEqual(browse(items, 47, { ...DEFAULT_FILTERS, cap: "any", sort: "ilvlDown" }, none).looks.map((l) => l.key), [2, 1, 3]);
});

test("sets show when the class may wear every piece by the level cap", () => {
  const paladin = classById(2)!;
  const plate = (id: number, type: string, lvl = 50) => item(id, { type, requiredLevel: lvl });
  const sets: ArmorSet[] = [
    { id: 1, name: "Plate set", pieces: [plate(1, "HEAD"), plate(2, "CHEST"), item(3, { type: "FINGER", itemClass: 4, subclass: 0 })] },
    { id: 2, name: "Priest set", classes: [5], pieces: [plate(4, "HEAD"), plate(5, "LEGS")] },
    { id: 3, name: "Early mail", pieces: [item(6, { type: "HEAD", subclass: 3, requiredLevel: 30 }), item(7, { type: "FEET", subclass: 3, requiredLevel: 30 })] },
  ];
  assert.deepEqual(setsFor(sets, paladin, 47, "soon").map((s) => s.id), [3], "plate set is level 50");
  assert.deepEqual(setsFor(sets, paladin, 47, "any").map((s) => s.id), [1, 3]);
  assert.deepEqual(setsFor(sets, paladin, 35, "any").map((s) => s.id), [1, 3], "any level looks ahead to plate");
  assert.deepEqual(Object.keys(setSlots(sets[0])), ["head", "chest"], "rings have no look");
  assert.deepEqual(setsFor(sets, classById(8)!, 60, "any"), [], "a mage wears no mail or plate");
});

test("a Forever character is name-surname, letters only", () => {
  assert.equal(characterSlug(" Putrofessor ", "Putricide"), "putrofessor-putricide");
  assert.equal(characterSlug("Æsir", "Drømmen"), "æsir-drømmen");
  assert.equal(characterSlug("a", "Putricide"), null);
  assert.equal(characterSlug("bad/name", "x y"), null);
  assert.equal(characterSlug("Thrall", ""), null);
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

test("the 3D link leaves out the ranged slot, which Wowhead has no place for", () => {
  const url = dressingRoomUrl({ raceId: 4, classId: 3, gender: "male", items: { ranged: 2825 } as never });
  assert.ok(url.endsWith("7M".repeat(13)));
});

const look = { classId: 7, raceId: 6, gender: "female" as const, level: 60 };

test("the outfit link carries pieces, ticks and name, and rejects junk", () => {
  const pieces = { head: { id: 1234, name: "x" }, offHand: { id: 99 }, ranged: { id: 7 } };
  const frag = shareFragment(look, pieces, ["head", "legs"], "Red & gold");
  assert.equal(frag, "v1~7~6~f~60~1234.0.0.0.0.0.0.0.0.0.0.0.99.7~1~Red%20%26%20gold");
  const back = readShareFragment("#" + frag)!;
  assert.deepEqual(back.look, look);
  assert.deepEqual(back.pieces, { head: { id: 1234 }, offHand: { id: 99 }, ranged: { id: 7 } });
  assert.deepEqual(back.got, ["head"], "a tick on an empty slot is dropped");
  assert.equal(back.name, "Red & gold");
  assert.equal(readShareFragment(frag.replace("~Red%20%26%20gold", "~%E0%A4%A"))?.name, "", "a mangled name is dropped");
  assert.equal(readShareFragment("#v1~6~6~f~60~0~0~"), null, "Death Knights are not in Forever");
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
      level: 60,
      surname: "Earthshaker",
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
  assert.equal(c.surname, "Earthshaker");
  assert.deepEqual(c.wearing, [
    { slot: "head", id: 2, name: "Mog Hat" },
    { slot: "feet", id: 4, name: "Boots" },
  ]);
  assert.equal(readCharacter({}, {}), null);
  assert.equal(readRender({ assets: [{ key: "inset", value: "i" }, { key: "main-raw", value: "m" }] }), "m");
});

test("search results drop grey items, placeholders and missing names", () => {
  const page = readSearch({
    pageCount: 3,
    results: [
      {
        data: {
          id: 1,
          name: { en_US: "Hat" },
          required_level: 10,
          level: 15,
          item_class: { id: 4 },
          item_subclass: { id: 4, name: { en_US: "Plate" } },
          inventory_type: { type: "HEAD" },
          appearances: [{ id: 777 }],
          quality: { type: "RARE" },
        },
      },
      { data: { id: 2, name: { en_US: "Junk" }, quality: { type: "POOR" } } },
      { data: { id: 3 } },
      { data: { id: 4, name: { en_US: "DNT LEGS" }, quality: { type: "UNCOMMON" } } },
      { data: { id: 5, name: { en_US: "[PH] Robe" }, quality: { type: "EPIC" } } },
      { data: { id: 6, name: { en_US: "Transmog UI Chest Item" }, quality: { type: "COMMON" } } },
    ],
  });
  assert.deepEqual(page, {
    pageCount: 3,
    items: [{ id: 1, name: "Hat", requiredLevel: 10, ilvl: 15, kind: "Plate", quality: "RARE", appearance: 777, type: "HEAD", itemClass: 4, subclass: 4 }],
  });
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

test("icons only from Blizzard's icon host, served through this site", () => {
  const forever = "https://render.worldofwarcraft.com/forever-us/icons/56/135349.jpg";
  assert.ok(isIconUrl(forever));
  assert.ok(isIconUrl("https://render-us.worldofwarcraft.com/icons/56/inv_sword_39.jpg"));
  assert.ok(!isIconUrl("https://evil.example/icons/56/a.jpg"));
  assert.ok(!isIconUrl("https://render.worldofwarcraft.com/forever-us/icons/../../x.jpg"));
  assert.ok(!isIconUrl("https://render.worldofwarcraft.com.evil.example/icons/56/a.jpg"));
  assert.equal(iconSrc(forever), `/transmog/icon?u=${encodeURIComponent(forever)}`);
  assert.equal(iconSrc("javascript:1"), undefined);
});

test("a media search gives icons by item id and skips anything else", () => {
  const icon = "https://render.worldofwarcraft.com/forever-us/icons/56/1.jpg";
  const map = readMediaSearch({
    results: [
      { data: { id: 5, assets: [{ key: "icon", value: icon }] } },
      { data: { id: 6, assets: [{ key: "icon", value: "https://elsewhere.example/icons/1.jpg" }] } },
      { data: {} },
    ],
  });
  assert.deepEqual([...map], [[5, icon]]);
});

test("stored copies age out by kind, and a search has one key whatever the order", () => {
  const now = Date.UTC(2026, 11, 19);
  const day = 86_400_000;
  assert.ok(isCurrent("search", new Date(now - 6 * day), now));
  assert.ok(!isCurrent("search", new Date(now - 7 * day), now));
  assert.ok(isCurrent("item", new Date(now - 29 * day), now));
  assert.ok(MAX_AGE.icon > MAX_AGE.item);
  const a = new URLSearchParams({ "name.en_US": "hat", _page: "1", namespace: "static-forever-us", locale: "en_US" });
  const b = new URLSearchParams({ _page: "1", "name.en_US": "hat" });
  assert.equal(searchKey(a), searchKey(b));
  assert.equal(searchKey(b), "_page=1&name.en_US=hat");
});


test("sets and class limits read from Blizzard's shapes", () => {
  assert.deepEqual(readItemSet({ id: 528, name: "Redemption Armor", items: [{ id: 22430 }, { id: 22431 }] }), {
    id: 528,
    name: "Redemption Armor",
    items: [22430, 22431],
  });
  assert.equal(readItemSet({ id: 1, name: "Empty", items: [] }), null);
  assert.deepEqual(readClasses({ preview_item: { requirements: { playable_classes: { links: [{ id: 2 }] } } } }), [2]);
  assert.equal(readClasses({ preview_item: {} }), undefined);
});

test("character renders pass through this site, and only Blizzard's", () => {
  const render = "https://render.worldofwarcraft.com/forever-us/character/6922/3/3626243-main-raw.png";
  assert.ok(isRenderUrl(render));
  assert.ok(!isRenderUrl("https://render.worldofwarcraft.com/forever-us/icons/56/1.jpg"));
  assert.ok(!isRenderUrl("https://evil.example/forever-us/character/1.png"));
  assert.equal(renderSrc(render), `/transmog/icon?u=${encodeURIComponent(render)}`);
});

test("the model pass through only reaches Wowhead's Forever viewer files", () => {
  assert.equal(modelPath(["modelviewer", "classicplus", "meta", "armor", "19", "744531.json"]), "modelviewer/classicplus/meta/armor/19/744531.json");
  assert.equal(modelPath(["modelviewer", "classicplus", "viewer", "viewer.min.js"]), "modelviewer/classicplus/viewer/viewer.min.js");
  assert.equal(modelPath(["modelviewer", "classic", "viewer", "viewer.min.js"]), null);
  assert.equal(modelPath(["modelviewer", "live", "viewer", "viewer.min.js"]), null);
  assert.equal(modelPath(["js", "jquery.js"]), null);
  assert.equal(modelPath(["modelviewer", "classicplus", "..", "..", "secret"]), null);
  assert.equal(modelPath(["modelviewer", "classicplus", "a?b=c"]), null);
  assert.equal(modelPath(["modelviewer", "classicplus", "", "x.json"]), null);
  assert.match(modelCache("modelviewer/classicplus/viewer/viewer.min.js"), /s-maxage=86400/);
  assert.match(modelCache("modelviewer/classicplus/m2/123.m2"), /immutable/);
});

test("an appearance's display id", () => {
  assert.equal(readDisplay({ id: 66289, item_display_info_id: 31091 }), 31091);
  assert.equal(readDisplay({ id: 1 }), null);
  assert.equal(readDisplay(null), null);
  assert.equal(readDisplay({ item_display_info_id: "7" }), null);
});

test("pieces go in the viewer's slots, male models only", () => {
  assert.equal(maleModel(1), 1);
  assert.equal(maleModel(8), 15);
  assert.equal(viewerSlot("head", "HEAD"), 1);
  assert.equal(viewerSlot("chest", "ROBE"), 20);
  assert.equal(viewerSlot("chest", undefined), 5);
  assert.equal(viewerSlot("back", "CLOAK"), 16);
  assert.equal(viewerSlot("mainHand", "TWOHWEAPON"), 21);
  assert.equal(viewerSlot("offHand", "SHIELD"), 14);
  assert.equal(viewerSlot("offHand", "WEAPON"), 22);
  assert.equal(viewerSlot("ranged", "RANGEDRIGHT"), 26);
});

test("an item's look from the item itself, for items the search misses", () => {
  assert.deepEqual(readItemLook({ id: 10823, appearances: [{ id: 4321 }], inventory_type: { type: "WEAPON" } }), { appearance: 4321, type: "WEAPON" });
  assert.deepEqual(readItemLook({}), { appearance: undefined, type: undefined });
});


test("the last character looked up is read back carefully", () => {
  assert.deepEqual(readLastCharacter('{"region":"us","name":"Loud","surname":"Shaxx"}'), { region: "us", name: "Loud", surname: "Shaxx" });
  assert.equal(readLastCharacter('{"region":"kr","name":"Loud","surname":"Shaxx"}'), null);
  assert.equal(readLastCharacter('{"region":"us","name":"","surname":"Shaxx"}'), null);
  assert.equal(readLastCharacter("not json"), null);
  assert.equal(readLastCharacter(null), null);
});

test("isHidden knows Blizzard's hidden appearances, by id or by name", () => {
  assert.equal(isHidden({ id: 134112 }), true);
  assert.equal(isHidden({ id: 1, name: "Hidden Pants" }), true);
  assert.equal(isHidden({ id: 10823, name: "Vanquisher's Sword" }), false);
});

test("a kind asks the same thing for every class and level, so one answer serves all", () => {
  for (const cls of CLASSES)
    for (const s of SLOTS)
      for (const level of [1, 39, 40, 60])
        for (const k of kindsFor(s.key, cls, level).kinds) assert.deepEqual(kindFor(s.key, k.key)?.query, k.query, `${cls.name} ${s.key} ${k.key}`);
  assert.equal(kindFor("head", "w1"), undefined);
});

test("Next and Previous walk the looks and go round", () => {
  const { looks } = browse([item(1), item(2), item(3, { appearance: 2 }), item(4)], 60, { ...DEFAULT_FILTERS, sort: "name" }, { hidden: [], favourites: [] });
  assert.deepEqual(looks.map((l) => l.pick.id), [1, 2, 4]);
  assert.equal(lookIndex(looks, 3), 1, "any item with the look counts");
  assert.equal(stepLook(looks, 3, 1)?.pick.id, 4);
  assert.equal(stepLook(looks, 4, 1)?.pick.id, 1);
  assert.equal(stepLook(looks, 1, -1)?.pick.id, 4);
  assert.equal(stepLook(looks, undefined, 1)?.pick.id, 1);
  assert.equal(stepLook(looks, 99, -1)?.pick.id, 4);
  assert.equal(stepLook([], 1, 1), undefined);
});

test("a worn piece finds its set, or one it looks like", () => {
  const sets: ArmorSet[] = [
    { id: 1, name: "Twin", pieces: [item(1, { appearance: 9 }), item(2, { type: "LEGS" })] },
    { id: 2, name: "Real", pieces: [item(3, { appearance: 9 }), item(4, { type: "FEET" }), item(5, { type: "FINGER" })] },
  ];
  const exact = goesWith(sets, "head", { id: 3, appearance: 9 });
  assert.equal(exact?.set.name, "Real");
  assert.deepEqual(Object.keys(exact!.rest), ["feet"], "neither the piece itself nor a ring");
  assert.equal(goesWith(sets, "head", { id: 77, appearance: 9 })?.set.name, "Twin");
  assert.equal(goesWith(sets, "head", { id: 77 }), null);
  assert.equal(goesWith(sets, "legs", { id: 3, appearance: 9 }), null, "only in its own slot");
});

test("the last character keeps a known race, and outfits compare by item", () => {
  assert.equal(readLastCharacter('{"region":"us","name":"Loud","surname":"Shaxx","raceId":1}')?.raceId, 1);
  assert.equal(readLastCharacter('{"region":"us","name":"Loud","surname":"Shaxx","raceId":998}')?.raceId, undefined);
  assert.equal(samePieces({ head: { id: 1, name: "A" } }, { head: { id: 1 } }), true);
  assert.equal(samePieces({ head: { id: 1 } }, {}), false);
});
