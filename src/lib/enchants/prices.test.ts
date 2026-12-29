import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FORMULAS, historyUrl, isFaction, readPrices } from "./prices.ts";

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

test("only the two factions, each with its own US PvP house", () => {
  assert.ok(isFaction("alliance") && isFaction("horde"));
  assert.ok(!isFaction("neutral") && !isFaction("toString"));
  assert.match(historyUrl("alliance"), /region=us&house=110$/);
  assert.match(historyUrl("horde"), /region=us&house=113$/);
});

test("every formula is an enchant on the page", () => {
  const page = readFileSync("public/enchant-finder.html", "utf8");
  for (const key of Object.keys(FORMULAS)) assert.ok(page.includes(`${key}|`), key);
});
