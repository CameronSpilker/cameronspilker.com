/**
 * Run with `npm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { format, grade, isBest, miss, parseBests, toHundredths } from "./stopwatch.ts";

test("elapsed time rounds down to hundredths, like a real readout", () => {
  assert.equal(toHundredths(9999), 999);
  assert.equal(toHundredths(10000), 1000);
  assert.equal(toHundredths(10009.9), 1000);
  assert.equal(toHundredths(-5), 0);
});

test("format shows seconds and hundredths, and minutes past sixty", () => {
  assert.equal(format(0), "0.00");
  assert.equal(format(987), "9.87");
  assert.equal(format(1000), "10.00");
  assert.equal(format(6230), "1:02.30");
});

test("a miss is signed: early is negative, late is positive", () => {
  assert.equal(miss(987, 10), -13);
  assert.equal(miss(1000, 10), 0);
  assert.equal(miss(512, 5), 12);
});

test("grades step out by distance, the same either side", () => {
  assert.equal(grade(0), "perfect");
  assert.equal(grade(-5), "sharp");
  assert.equal(grade(5), "sharp");
  assert.equal(grade(6), "close");
  assert.equal(grade(-25), "close");
  assert.equal(grade(100), "off");
  assert.equal(grade(-101), "lost");
});

test("a best has to be strictly closer, either side", () => {
  assert.equal(isBest({}, 10, 300), true);
  assert.equal(isBest({ 10: -12 }, 10, 12), false);
  assert.equal(isBest({ 10: -12 }, 10, 11), true);
  assert.equal(isBest({ 10: -12 }, 5, 50), true);
});

test("saved bests survive a round trip and junk is dropped", () => {
  assert.deepEqual(parseBests(JSON.parse(JSON.stringify({ 10: -3, 5: 7 }))), { 10: -3, 5: 7 });
  assert.deepEqual(parseBests({ 10: 1.5, 30: "x", 7: 2 }), {});
  assert.deepEqual(parseBests(null), {});
  assert.deepEqual(parseBests([1, 2]), {});
});
