import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FORMULAS, historyUrl, readPrices } from "./prices.ts";

const DAY = 86_400;
const T = 1_798_502_400;
const CRUSADER = "Weapon|Crusader";
const id = FORMULAS[CRUSADER];
const days = Array.from({ length: 9 }, (_, i) => T - (8 - i) * DAY);
const fields = ["minp", "mkt", "med", "qty"];
const row = days.map((_, i) => [(i + 1) * 100, 1, 1, 1]);

test("reads today's lowest price and the one a week before", () => {
  const out = readPrices({ days, fields, items: { [id]: row } });
  assert.equal(out?.day, T);
  assert.deepEqual(out?.prices[CRUSADER], [id, 900, 200]);
});

test("a formula nobody is selling has no price", () => {
  const out = readPrices({ days, fields, items: { [id]: row } });
  assert.deepEqual(out?.prices["Weapon|Lifestealing"], [FORMULAS["Weapon|Lifestealing"], null, null]);
});

test("a missing day a week back gives no comparison rather than the wrong day", () => {
  const out = readPrices({ days: days.filter((d) => d !== T - 7 * DAY), fields, items: { [id]: row.filter((_, i) => i !== 1) } });
  assert.deepEqual(out?.prices[CRUSADER], [id, 900, null]);
});

test("finds the price by its field name, not its place", () => {
  const out = readPrices({ days, fields: ["mkt", "minp"], items: { [id]: days.map(() => [5, 7]) } });
  assert.deepEqual(out?.prices[CRUSADER], [id, 7, 7]);
});

test("refuses an answer it does not understand", () => {
  for (const bad of [null, "x", [], {}, { days: [], fields, items: {} }, { days, fields: ["mkt"], items: {} }, { days, fields, items: {} }]) {
    assert.equal(readPrices(bad), null);
  }
});

test("each region, realm type and faction has its own house", () => {
  assert.match(historyUrl("us", "pvp", "alliance") ?? "", /region=us&house=110$/);
  assert.match(historyUrl("eu", "pvp", "horde") ?? "", /region=eu&house=113$/);
  const all = ["us", "eu"].flatMap((r) => ["pvp", "pve", "rp", "rppvp"].flatMap((t) => ["alliance", "horde"].map((f) => historyUrl(r, t, f))));
  assert.ok(all.every(Boolean));
  assert.equal(new Set(all).size, 16);
});

test("an auction house that does not exist has no address", () => {
  for (const [r, t, f] of [["kr", "pvp", "horde"], ["us", "toString", "horde"], ["us", "pvp", "neutral"], ["us", "pvp", "toString"]]) {
    assert.equal(historyUrl(r, t, f), null);
  }
});

test("the page's picker offers only houses that exist", () => {
  const page = readFileSync("public/enchant-finder.html", "utf8");
  const values = [...page.matchAll(/<option value="(\w+)\/(\w+)">/g)];
  assert.equal(values.length, 8);
  for (const [, region, realm] of values) assert.ok(historyUrl(region, realm, "horde"), `${region}/${realm}`);
});

test("every formula is an enchant on the page", () => {
  const page = readFileSync("public/enchant-finder.html", "utf8");
  for (const key of Object.keys(FORMULAS)) assert.ok(page.includes(`${key}|`), key);
});

test("every named vendor and mob on the page has its own Wowhead link", () => {
  const page = readFileSync("public/enchant-finder.html", "utf8");
  const npcs = JSON.parse(page.match(/const NPC=(\{.*?\});/)?.[1] ?? "{}");
  const rows = (page.match(/const RAW=`([\s\S]*?)`;/)?.[1] ?? "").split("\n").map((l) => l.split("|"));
  // Trainers, world drops and enchants nobody can get yet name no one.
  const named = rows.filter((r) => /^[VFRQMD]$/.test(r[5]) && r[6] !== "Several vendors");
  assert.ok(named.length > 50);
  for (const row of named) {
    for (const who of row[6].split(" or ")) assert.ok(npcs[who.replace(/ \(elite\)$| and others$/, "")], `${row[1]}: ${who}`);
  }
});
