/**
 * Run with `npm test`. The kickoff reveal and the catch up, from made up bets.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { catchUp, reveal } from "./recap.ts";
import type { BetStatus, Side } from "./types.ts";

let n = 0;
function bet(userId: string, side: Side, stake: number, status: BetStatus = "open", extra: { line?: number; gameId?: string; settledAt?: string } = {}) {
  const paid = status === "won" ? stake * 2 : status === "push" || status === "void" ? stake : status === "lost" ? 0 : null;
  return { id: `b${++n}`, userId, side, line: extra.line ?? -3.5, stake, status, paid, gameId: extra.gameId ?? "g1", settledAt: extra.settledAt ?? null };
}

test("reveal splits picks by side, biggest stake first, and leaves out void bets", () => {
  const r = reveal([bet("a", "home", 100), bet("b", "home", 300), bet("c", "away", 50), bet("d", "away", 500, "void")]);
  assert.deepEqual(
    r.home.bets.map((b) => b.userId),
    ["b", "a"],
  );
  assert.equal(r.home.chips, 400);
  assert.equal(r.away.chips, 50);
  assert.equal(r.people, 3);
  assert.equal(r.chips, 450);
});

test("reveal names someone alone against two or more, and only then", () => {
  assert.deepEqual(reveal([bet("a", "home", 100), bet("b", "home", 100), bet("c", "away", 100)]).alone, { userId: "c", side: "away" });
  assert.equal(reveal([bet("a", "home", 100), bet("c", "away", 100)]).alone, null, "one each is not alone");
  assert.equal(reveal([bet("a", "home", 100), bet("b", "home", 100)]).alone, null, "nobody on the other side");
  const twice = reveal([bet("a", "home", 100), bet("b", "home", 100), bet("c", "away", 100), bet("c", "away", 50)]);
  assert.deepEqual(twice.alone, { userId: "c", side: "away" }, "two bets from one person is still one person");
});

const people = [
  { userId: "me", profit: 150, balance: 1150, inPlay: 0 },
  { userId: "sam", profit: 100, balance: 1100, inPlay: 0 },
  { userId: "kit", profit: 120, balance: 1120, inPlay: 0 },
];
const games = [
  { id: "g1", homeScore: 24, awayScore: 20 }, // home by 4
  { id: "g2", homeScore: 17, awayScore: 14 }, // home by 3
];
const since = "2026-12-16T03:00:00Z";
const after = "2026-12-16T06:00:00Z";
const before = "2026-12-16T01:00:00Z";

test("catch up is null on a first visit or when nothing settled since", () => {
  const bets = [bet("me", "home", 100, "won", { settledAt: before })];
  assert.equal(catchUp({ me: "me", since: null, people, bets, games }), null);
  assert.equal(catchUp({ me: "me", since, people, bets, games }), null);
  assert.equal(catchUp({ me: "me", since, people, bets: [bet("me", "home", 100, "open")], games }), null);
});

test("catch up sums your results since, and how far you moved", () => {
  const bets = [
    bet("me", "home", 200, "won", { line: -3.5, gameId: "g1", settledAt: after }), // covered by 0.5
    bet("me", "away", 50, "lost", { line: 1.5, gameId: "g2", settledAt: after }), // home by 3, missed by 1.5
    bet("sam", "home", 100, "lost", { line: -3.5, gameId: "g2", settledAt: after }), // home by 3, missed by 0.5
    bet("kit", "home", 300, "won", { line: -1.5, gameId: "g1", settledAt: before }),
  ];
  const c = catchUp({ me: "me", since, people, bets, games })!;
  assert.equal(c.mine.length, 2);
  assert.equal(c.net, 200 - 50);
  assert.equal(c.mine[0].points, 0.5);
  assert.equal(c.mine[1].points, -1.5);
  // Before: me 150 - 150 = 0, sam 100 + 100 = 200, kit 120. So third, now first.
  assert.deepEqual(c.rank, { was: 3, now: 1, of: 3 });
  assert.equal(c.games, 2);
  assert.deepEqual(c.best, { userId: "me", net: 150 });
  assert.deepEqual(c.beat, { userId: "sam", gameId: "g2", points: -0.5 });
});

test("catch up shows the league's night even when you had nothing on it", () => {
  const c = catchUp({ me: "me", since, people, bets: [bet("kit", "home", 100, "lost", { line: -10, settledAt: after })], games })!;
  assert.equal(c.mine.length, 0);
  assert.equal(c.net, 0);
  assert.equal(c.best, null, "nobody made anything");
  assert.equal(c.beat, null, "missed by 6 is not a bad beat");
});
