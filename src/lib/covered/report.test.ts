import { test } from "node:test";
import assert from "node:assert/strict";
import { csvField, filterQuery, parseFilter, toCsv, winRate } from "./report.ts";

test("parseFilter keeps good values and drops the rest", () => {
  assert.deepEqual(parseFilter({ league: "abCD1234", from: "2026-12-01", to: "2026-12-31", kind: "payout" }), {
    league: "abCD1234",
    from: "2026-12-01",
    to: "2026-12-31",
    kind: "payout",
  });
  assert.deepEqual(parseFilter({ league: "x'; drop", from: "2026-02-31", to: "soon", kind: "bribe" }), {
    league: null,
    from: null,
    to: null,
    kind: null,
  });
  assert.deepEqual(parseFilter({}), { league: null, from: null, to: null, kind: null });
});

test("parseFilter takes the first of a repeated value and swaps a backwards range", () => {
  const f = parseFilter({ kind: ["stake", "join"], from: "2026-12-31", to: "2026-12-01" });
  assert.equal(f.kind, "stake");
  assert.equal(f.from, "2026-12-01");
  assert.equal(f.to, "2026-12-31");
});

test("filterQuery writes only what is set, with a change applied", () => {
  const f = parseFilter({ league: "abcd1234", kind: "stake" });
  assert.equal(filterQuery(f), "?league=abcd1234&kind=stake");
  assert.equal(filterQuery(f, { kind: null }), "?league=abcd1234");
  assert.equal(filterQuery(parseFilter({})), "");
});

test("csvField quotes what needs it and defuses formulas", () => {
  assert.equal(csvField("plain"), "plain");
  assert.equal(csvField('say "hi", ok'), '"say ""hi"", ok"');
  assert.equal(csvField("two\nlines"), '"two\nlines"');
  assert.equal(csvField("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvField("@cmd"), "'@cmd");
  assert.equal(csvField(-200), "-200");
  assert.equal(csvField("+150"), "+150");
  assert.equal(csvField(null), "");
  assert.equal(csvField(new Date("2026-12-15T16:00:00Z")), "2026-12-15T16:00:00.000Z");
  assert.equal(csvField({ result: "won" }), '"{""result"":""won""}"');
});

test("toCsv joins rows with CRLF", () => {
  assert.equal(toCsv(["a", "b"], [[1, "x,y"]]), 'a,b\r\n1,"x,y"\r\n');
});

test("winRate ignores pushes and voids, and is null before any decided bet", () => {
  assert.equal(winRate(0, 0), null);
  assert.equal(winRate(2, 1), 67);
  assert.equal(winRate(5, 0), 100);
});
