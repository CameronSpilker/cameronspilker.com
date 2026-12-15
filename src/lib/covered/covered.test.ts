/**
 * Run with `npm test`.
 *
 * Covered's pure parts: lines from each side, grading a final score, even
 * money payouts, the words on the bet slip, the ESPN reader (against a
 * trimmed copy of the real feed), rebuys, stakes and standings.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chips, coverRule, formatLine, grade, payout, sideLine, signedChips } from "./lines.ts";
import { readHomeLine, readScoreboard, roundName } from "./espn.ts";
import { canRebuy, checkStake, cleanStartingChips, cleanUsername, rankStandings } from "./rules.ts";
import { SLATES } from "./slates.ts";

test("a line reads from either side", () => {
  assert.equal(sideLine(-1.5, "home"), -1.5);
  assert.equal(sideLine(-1.5, "away"), 1.5);
  assert.ok(Object.is(sideLine(0, "away"), 0), "never -0");
  assert.equal(formatLine(-1.5), "−1.5");
  assert.equal(formatLine(7), "+7");
  assert.equal(formatLine(0), "PK");
});

test("grading: favourites must win by more than the line", () => {
  // BYU -1.5 at home.
  assert.equal(grade("home", -1.5, 24, 22), "won");
  assert.equal(grade("home", -1.5, 24, 23), "lost");
  assert.equal(grade("away", 1.5, 24, 23), "won", "Indiana +1.5 covers a one point loss");
  assert.equal(grade("away", 1.5, 20, 24), "won");
  // Whole numbers can push.
  assert.equal(grade("home", -7, 31, 24), "push");
  assert.equal(grade("away", 7, 31, 24), "push");
  assert.equal(grade("home", -7, 32, 24), "won");
  assert.equal(grade("away", 7, 32, 24), "lost");
});

test("even money payouts", () => {
  assert.equal(payout(500, "won"), 1000);
  assert.equal(payout(500, "lost"), 0);
  assert.equal(payout(500, "push"), 500);
  assert.equal(payout(500, "void"), 500);
});

test("the slip says what has to happen in words", () => {
  assert.deepEqual(coverRule("BYU", -1.5), { win: "BYU wins by 2 or more", push: null });
  assert.deepEqual(coverRule("Indiana", 1.5), { win: "Indiana wins, or loses by 1", push: null });
  assert.equal(coverRule("Texas", -7).win, "Texas wins by 8 or more");
  assert.equal(coverRule("Texas", -7).push, "If Texas wins by exactly 7, you get your chips back.");
  assert.equal(coverRule("Boise State", 18.5).win, "Boise State wins, or loses by 18 or fewer");
  assert.equal(coverRule("Iowa", 0.5).win, "Iowa wins");
  assert.equal(coverRule("Iowa", 7).push, "If Iowa loses by exactly 7, you get your chips back.");
});

test("chips format the same everywhere", () => {
  assert.equal(chips(1000), "1,000");
  assert.equal(chips(1234567), "1,234,567");
  assert.equal(chips(0), "0");
  assert.equal(signedChips(250), "+250");
  assert.equal(signedChips(-1500), "−1,500");
});

test("the ESPN reader, against the real feed", () => {
  const json = JSON.parse(readFileSync(new URL("./espn.fixture.json", import.meta.url), "utf8"));
  const slate = SLATES[0];
  const games = readScoreboard(json, slate.key, slate.keep);
  assert.equal(games.length, 2, "the Celebration Bowl is not a playoff game");

  const [first, quarter] = games;
  assert.equal(first.home?.short, "BYU");
  assert.equal(first.away?.short, "Indiana");
  assert.equal(first.homeLine, -1.5);
  assert.equal(first.kickoff, "2026-12-19T01:00:00.000Z");
  assert.equal(first.round, "First Round");
  assert.equal(first.state, "pre");
  assert.equal(first.homeScore, null);
  assert.equal(first.home?.color, "0047ba");
  assert.equal(first.home?.rank, 8);
  assert.equal(first.home?.logo, "/covered/logos/252.png", "the local copy wins");

  assert.equal(quarter.away, null, "an unfilled bracket slot is no team");
  assert.equal(quarter.homeLine, null);
  assert.equal(quarter.round, "Quarterfinal · Cotton Bowl");
});

test("the line falls back to the summary text", () => {
  assert.equal(readHomeLine({ details: "BYU -1.5" }, "BYU", "IU"), -1.5);
  assert.equal(readHomeLine({ details: "IU -3" }, "BYU", "IU"), 3);
  assert.equal(readHomeLine({ details: "EVEN" }, "BYU", "IU"), 0);
  assert.equal(readHomeLine({ details: "XYZ -3" }, "BYU", "IU"), null);
  assert.equal(readHomeLine(undefined, "BYU", "IU"), null);
});

test("round names lose their sponsors", () => {
  assert.equal(roundName("College Football Playoff Semifinal at the Capital One Orange Bowl"), "Semifinal · Orange Bowl");
  assert.equal(roundName("College Football Playoff National Championship Presented by AT&T"), "National Championship");
});

test("a rebuy is for someone who is out", () => {
  assert.equal(canRebuy({ balance: 0, inPlay: 0, rebuys: 0 }), true);
  assert.equal(canRebuy({ balance: 0, inPlay: 100, rebuys: 0 }), false, "a bet still riding");
  assert.equal(canRebuy({ balance: 5, inPlay: 0, rebuys: 0 }), false);
  assert.equal(canRebuy({ balance: 0, inPlay: 0, rebuys: 1 }), false, "only one");
});

test("stakes are whole chips within the balance", () => {
  assert.deepEqual(checkStake("500", 1000), { ok: true, stake: 500 });
  assert.deepEqual(checkStake("1,000", 1000), { ok: true, stake: 1000 });
  assert.deepEqual(checkStake(0, 1000), { ok: false, reason: "too_small" });
  assert.deepEqual(checkStake(1001, 1000), { ok: false, reason: "too_big" });
  assert.deepEqual(checkStake(2.5, 1000), { ok: false, reason: "not_a_number" });
  assert.deepEqual(checkStake("abc", 1000), { ok: false, reason: "not_a_number" });
});

test("standings rank by profit, so a rebuy lifts no one", () => {
  const rows = rankStandings([
    { userId: "a", balance: 1000, inPlay: 0, profit: 0 },
    // Went broke, rebought: more chips than b, but down 1,000.
    { userId: "b", balance: 1000, inPlay: 0, profit: -1000 },
    { userId: "c", balance: 900, inPlay: 300, profit: 200 },
    { userId: "d", balance: 1200, inPlay: 0, profit: 200 },
  ]);
  assert.deepEqual(
    rows.map((r) => [r.userId, r.rank]),
    [
      ["c", 1],
      ["d", 1],
      ["a", 3],
      ["b", 4],
    ],
  );
});

test("inputs", () => {
  assert.equal(cleanUsername(" @Cam_S "), "cam_s");
  assert.equal(cleanUsername("no spaces"), null);
  assert.equal(cleanUsername("ab"), null);
  assert.equal(cleanStartingChips("1000"), 1000);
  assert.equal(cleanStartingChips("1234"), null);
});

test("the chart steps once per game, in kickoff order", async () => {
  const { profitSeries } = await import("./series.ts");
  const kick = new Map([
    ["g1", 100],
    ["g2", 200],
  ]);
  const s = profitSeries(
    [
      { userId: "a", gameId: "g2", stake: 100, paid: 0 },
      { userId: "a", gameId: "g1", stake: 100, paid: 200 },
      { userId: "a", gameId: "g1", stake: 50, paid: 50 },
    ],
    kick,
    ["a", "b"],
  );
  assert.deepEqual(s.get("a"), [
    { t: 100, profit: 100 },
    { t: 200, profit: 0 },
  ]);
  assert.deepEqual(s.get("b"), []);
});

test("an ID token is only trusted with every claim right", async () => {
  const { readIdToken, safeNext } = await import("./oidc.ts");
  const now = Date.UTC(2026, 11, 15);
  const token = (claims: Record<string, unknown>) =>
    `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
  const good = { iss: "https://accounts.google.com", aud: "client", exp: now / 1000 + 60, email_verified: true, sub: "123", email: "a@b.co", name: "Al" };
  assert.deepEqual(readIdToken(token(good), "client", now), { sub: "123", email: "a@b.co", name: "Al" });
  assert.equal(readIdToken(token({ ...good, aud: "other" }), "client", now), null, "another app's token");
  assert.equal(readIdToken(token({ ...good, iss: "https://evil.example" }), "client", now), null);
  assert.equal(readIdToken(token({ ...good, exp: now / 1000 - 1 }), "client", now), null, "expired");
  assert.equal(readIdToken(token({ ...good, email_verified: false }), "client", now), null);
  assert.equal(readIdToken("garbage", "client", now), null);
  assert.equal(readIdToken(token(good), "", now), null, "no client id configured");

  assert.equal(safeNext("/covered/join/abc"), "/covered/join/abc");
  assert.equal(safeNext("//evil.com"), "/covered/home");
  assert.equal(safeNext("https://evil.com/covered"), "/covered/home");
  assert.equal(safeNext("/covered\\@evil.com"), "/covered/home");
  assert.equal(safeNext(null), "/covered/home");
});

test("playoff teams use this site's own logos", async () => {
  const { localLogo } = await import("./logos.ts");
  for (const id of ["252", "84", "2294", "2633", "68", "251", "2641", "2390", "254", "87", "61", "154"]) {
    assert.equal(localLogo(id), `/covered/logos/${id}.png`, id);
  }
  assert.equal(localLogo("-2"), null);
  assert.equal(localLogo(null), null);
});

test("a stack is made of real chips that add up to the amount", async () => {
  const { chipStack, chipValues, slipChips, tappedStack } = await import("./visual.ts");
  assert.deepEqual(
    chipValues(1000).map((c) => c.value),
    [250, 100, 50, 25, 5, 1],
  );
  assert.deepEqual(
    chipValues(5000).map((c) => c.value),
    [1250, 500, 250, 125, 25, 1],
  );
  assert.deepEqual(
    slipChips(1000).map((c) => c.value),
    [25, 50, 100, 250],
  );
  const short = (a: number, start = 1000) => chipStack(a, start).map((c) => `${c.count}x${c.value}`);
  assert.deepEqual(short(400), ["1x250", "1x100", "1x50"]);
  assert.deepEqual(short(25), ["1x25"]);
  assert.deepEqual(short(1300), ["5x250", "1x50"]);
  assert.deepEqual(short(37), ["1x25", "2x5", "2x1"]);
  assert.deepEqual(short(0), []);
  for (const start of [1000, 5000, 10000])
    for (let a = 0; a <= 3 * start; a += 13) {
      const total = chipStack(a, start).reduce((n, c) => n + c.count * c.value, 0);
      assert.equal(total, a, `${a} in a ${start} league`);
    }
  // Two 25s tapped stay two 25s, not one 50.
  assert.deepEqual(
    tappedStack([25, 25, 100], 1000).map((c) => `${c.count}x${c.value}`),
    ["1x100", "2x25"],
  );
});

test("where a final landed against the line", async () => {
  const { coverMargin, marginStrip } = await import("./visual.ts");
  // Indiana +1.5, lost 24-23: covered by half a point.
  assert.equal(coverMargin("away", 1.5, 24, 23).points, 0.5);
  // Texas -18.5, won 30-20: missed by 8.5.
  assert.equal(coverMargin("home", -18.5, 30, 20).points, -8.5);
  assert.equal(coverMargin("home", -3, 50, 0).at, 1, "clamped");
  // BYU -1.5 at home: the cut sits 1.5 points right of a tie.
  const s = marginStrip(-1.5, "home");
  assert.ok(Math.abs(s.cut - (22.5 / 42)) < 1e-9);
  assert.equal(s.winRight, true);
  assert.equal(marginStrip(-1.5, "away").winRight, false);
});

test("form and streaks", async () => {
  const { form, streak, pickSplit } = await import("./visual.ts");
  assert.deepEqual(form(["won", "lost", "won", "won", "push", "won"], 3), ["won", "push", "won"]);
  assert.deepEqual(streak(["lost", "won", "push", "won"]), { kind: "won", n: 2 });
  assert.deepEqual(streak(["won", "lost", "lost"]), { kind: "lost", n: 2 });
  assert.equal(streak(["push"]), null);
  assert.deepEqual(pickSplit([{ side: "home", stake: 100 }, { side: "away", stake: 50 }, { side: "home", stake: 25 }]), {
    away: 1,
    home: 2,
    awayChips: 50,
    homeChips: 125,
  });
});

/* Lifetime stats --------------------------------------------------------- */

import { betStats, breakdown, filterBets, netSeries, newestFirst, pickOf, runningNet, type StatBet } from "./stats.ts";

const sb = (over: Partial<StatBet>): StatBet => ({
  id: over.id ?? "x",
  leagueCode: "a",
  sport: "cfb",
  side: "home",
  line: -3.5,
  stake: 100,
  status: "won",
  paid: 200,
  kickoff: "2026-12-19T00:00:00Z",
  ...over,
});

const ledger: StatBet[] = [
  sb({ id: "1", status: "won", paid: 200, stake: 100, kickoff: "2026-12-19T00:00:00Z" }),
  sb({ id: "2", status: "lost", paid: 0, stake: 50, line: 6.5, kickoff: "2026-12-20T00:00:00Z" }),
  sb({ id: "3", status: "push", paid: 25, stake: 25, line: 7, leagueCode: "b", kickoff: "2026-12-21T00:00:00Z" }),
  sb({ id: "4", status: "won", paid: 500, stake: 250, leagueCode: "b", kickoff: "2026-12-22T00:00:00Z" }),
  sb({ id: "5", status: "open", paid: null, stake: 75, kickoff: "2026-12-30T00:00:00Z" }),
  sb({ id: "6", status: "void", paid: 40, stake: 40, kickoff: "2026-12-23T00:00:00Z" }),
];

test("lifetime stats count settled bets and leave refunds out", () => {
  const s = betStats(ledger);
  assert.equal(s.bets, 5, "a refunded bet is not a bet placed");
  assert.deepEqual([s.wins, s.losses, s.pushes, s.open], [2, 1, 1, 1]);
  assert.equal(s.staked, 425);
  assert.equal(s.net, 100 + -50 + 0 + 250);
  assert.equal(s.roi, Math.round((300 / 425) * 100));
  assert.equal(s.winRate, 67);
  assert.equal(s.inPlay, 75);
  assert.equal(s.avgStake, Math.round((100 + 50 + 25 + 250 + 75) / 5));
  assert.equal(s.best, 250);
  assert.equal(s.worst, -50);
  assert.deepEqual(s.streak, { kind: "won", n: 1 }, "won, lost, push, won: the push is skipped and the loss ends the run");
});

test("no settled bets means no rates rather than zero", () => {
  const s = betStats([sb({ status: "open", paid: null })]);
  assert.equal(s.roi, null);
  assert.equal(s.winRate, null);
  assert.equal(s.net, 0);
  assert.equal(s.best, 0);
  assert.equal(s.worst, 0);
  assert.equal(betStats([]).avgStake, 0);
});

test("filters narrow by league, pick and result", () => {
  assert.deepEqual(filterBets(ledger, { league: "b" }).map((b) => b.id), ["3", "4"]);
  assert.deepEqual(filterBets(ledger, { pick: "dog" }).map((b) => b.id), ["2", "3"]);
  assert.deepEqual(filterBets(ledger, { result: "won", league: "a" }).map((b) => b.id), ["1"]);
  assert.equal(filterBets(ledger, { sport: "nfl" }).length, 0);
  assert.equal(filterBets(ledger, {}).length, ledger.length);
  assert.equal(pickOf(0), null, "a pick'em is neither side");
});

test("the net line runs in kickoff order and ends at the net", () => {
  const shuffled = [ledger[3], ledger[0], ledger[2], ledger[1]];
  const line = netSeries(shuffled);
  assert.deepEqual(line.map((p) => p.delta), [100, -50, 0, 250]);
  assert.equal(line.at(-1)!.value, betStats(ledger).net);
});

test("a breakdown has a row per league, best first, adding up to the whole", () => {
  const rows = breakdown(ledger, (b) => b.leagueCode);
  assert.deepEqual(rows.map((r) => r.key), ["b", "a"]);
  assert.equal(rows.reduce((n, r) => n + r.stats.net, 0), betStats(ledger).net);
});

test("the log's running total follows kickoff order and skips open and refunded bets", () => {
  const run = runningNet(ledger);
  assert.deepEqual([...run.entries()], [["1", 100], ["2", 50], ["3", 50], ["4", 300]]);
  assert.equal(run.has("5"), false);
  assert.equal(run.has("6"), false);
});

test("read newest first, the running total steps back to the first bet without a jump", () => {
  const tie = [sb({ id: "b", kickoff: "2026-12-19T00:00:00Z", paid: 0, status: "lost" }), sb({ id: "a", kickoff: "2026-12-19T00:00:00Z" }), sb({ id: "c", kickoff: "2026-12-20T00:00:00Z" })];
  const run = runningNet(tie);
  const totals = newestFirst(tie).map((b) => run.get(b.id)!);
  const nets = newestFirst(tie).map((b) => (b.paid ?? 0) - b.stake);
  for (let i = 0; i < totals.length - 1; i++) assert.equal(totals[i] - nets[i], totals[i + 1], "each total is the one below it plus this bet");
});
