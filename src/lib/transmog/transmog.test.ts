/**
 * Run with `npm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLASSES, SLOTS, armorAt, classById, queriesFor } from "./data.ts";
import { characterSlug, itemSearchParams, positiveInt, searchText } from "./query.ts";
import { ALPHABET, decode, dressingRoomUrl, encode } from "./wowhead.ts";
import { listText, parseOutfits, readShareFragment, shareFragment, upsertOutfit, type Outfit } from "./outfits.ts";
import { isCurrent, MAX_AGE, searchKey } from "./keep.ts";
import { qrDataUrl, qrSvg } from "./qr.ts";
import { iconSrc, isIconUrl, readCharacter, readItem, readMediaSearch, readRender, readSearch } from "./blizzard.ts";

test("Classic's nine classes, each with gear for every slot but maybe off hand and ranged", () => {
  assert.equal(CLASSES.length, 9);
  assert.equal(classById(6), undefined, "no Death Knights in Forever");
  for (const cls of CLASSES) {
    assert.ok(cls.armor.every((a) => [1, 2, 3, 4].includes(a)), cls.name);
    for (const s of SLOTS) {
      if (s.key === "offHand" || s.key === "ranged") continue;
      assert.ok(queriesFor(s.key, cls, 60).length > 0, `${cls.name} ${s.key}`);
    }
  }
});

test("armor follows the level: mail to plate and leather to mail at 40", () => {
  const warrior = classById(1)!;
  assert.equal(armorAt(warrior, 39), 3);
  assert.equal(armorAt(warrior, 40), 4);
  assert.equal(armorAt(classById(3)!, 20), 2);
  const [q] = queriesFor("chest", classById(8)!, 60);
  assert.deepEqual(q.subclasses, [1, 5]);
  assert.deepEqual(q.inventoryTypes, ["CHEST", "ROBE"]);
  assert.deepEqual(queriesFor("legs", warrior, 30)[0].subclasses, [3, 5]);
  assert.equal(queriesFor("back", warrior, 60)[0].subclasses, undefined);
});

test("the off hand follows the class: shields, frills, second weapons", () => {
  const kinds = (id: number) => queriesFor("offHand", classById(id)!, 60).map((q) => q.inventoryTypes[0]);
  assert.deepEqual(kinds(1), ["SHIELD", "WEAPON"]); // warrior
  assert.deepEqual(kinds(8), ["HOLDABLE"]); // mage
  assert.deepEqual(kinds(4), ["WEAPON"]); // rogue
  assert.deepEqual(kinds(7), ["SHIELD", "HOLDABLE"]); // shaman: no dual wield in Classic
  const rogue = queriesFor("offHand", classById(4)!, 60)[0];
  assert.ok(!rogue.subclasses!.includes(8), "no two handed swords in the off hand");
});

test("bows, guns and wands go in the ranged slot, not the main hand", () => {
  const hunterMain = queriesFor("mainHand", classById(3)!, 60)[0];
  assert.ok(!hunterMain.subclasses!.includes(2));
  assert.deepEqual(queriesFor("ranged", classById(3)!, 60)[0].subclasses, [2, 3, 18]);
  assert.deepEqual(queriesFor("ranged", classById(5)!, 60)[0].subclasses, [19]);
  assert.deepEqual(queriesFor("ranged", classById(2)!, 60), [], "paladins have no ranged weapon");
});

test("search params join choices with || and cap the level at 60", () => {
  const p = itemSearchParams(queriesFor("legs", classById(1)!, 60)[0], { level: 500, text: "dread", page: 2 });
  assert.equal(p.get("item_class.id"), "4");
  assert.equal(p.get("item_subclass.id"), "4||5");
  assert.equal(p.get("inventory_type.type"), "LEGS");
  assert.equal(p.get("required_level"), "[0,60]");
  assert.equal(p.get("name.en_US"), "dread");
  assert.equal(p.get("_page"), "2");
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
      { data: { id: 1, name: { en_US: "Hat" }, required_level: 10, item_subclass: { name: { en_US: "Plate" } }, quality: { type: "RARE" } } },
      { data: { id: 2, name: { en_US: "Junk" }, quality: { type: "POOR" } } },
      { data: { id: 3 } },
      { data: { id: 4, name: { en_US: "DNT LEGS" }, quality: { type: "UNCOMMON" } } },
      { data: { id: 5, name: { en_US: "[PH] Robe" }, quality: { type: "EPIC" } } },
      { data: { id: 6, name: { en_US: "Transmog UI Chest Item" }, quality: { type: "COMMON" } } },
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

test("the image's QR code is a square SVG with a quiet border", () => {
  const { svg, size } = qrSvg("https://cameronspilker.com/transmog#v1~2~1~m~47");
  assert.ok(size >= 29);
  assert.match(svg, new RegExp(`viewBox="0 0 ${size} ${size}"`));
  assert.ok(svg.includes("M4 4h1v1h-1z"), "finder pattern starts inside the quiet zone");
  assert.ok(qrDataUrl("x").startsWith("data:image/svg+xml;base64,"));
});
