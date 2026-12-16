/**
 * Run with `npm test`.
 *
 * Covered's pure parts: lines from each side, grading a final score, even
 * money payouts, the words on the bet slip, the ESPN reader (against a
 * trimmed copy of the real feed), rebuys, stakes and standings.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chips, coverRule, formatLine, needParts, needs, grade, payout, sideLine, signedChips } from "./lines.ts";
import { dayLabel, nflPlayoffRound, readEvent, readHomeLine, readScoreboard, roundName, tournamentRound } from "./espn.ts";
import { canRebuy, checkStake, cleanStartingChips, cleanUsername, rankStandings } from "./rules.ts";
import { LAST_MS, lockStage, SOON_MS } from "./kickoff.ts";
import { findSlate, onBoard, openSlates, SLATES, SPORTS as SPORTS_FOR_TEST, syncDays } from "./slates.ts";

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

test("each side of a spread says what it needs, with no team name", () => {
  assert.equal(needs(-6.5), "wins by 7 or more");
  assert.equal(needs(6.5), "wins, or loses by 6 or fewer");
  assert.equal(needs(-7), "wins by 8 or more", "a 7 point win is a push, not a cover");
  assert.equal(needs(7), "wins, or loses by 6 or fewer", "a 7 point loss is a push, not a cover");
  assert.equal(needs(1.5), "wins, or loses by 1");
  assert.equal(needs(0.5), "wins");
  assert.equal(needs(0), "wins");
  assert.deepEqual(needParts(-6.5), { lead: "wins by ", margin: "7 or more" });
  assert.deepEqual(needParts(6.5), { lead: "wins, or loses by ", margin: "6 or fewer" });
  assert.deepEqual(needParts(1.5), { lead: "wins, or loses by ", margin: "1" });
  assert.deepEqual(needParts(0), { lead: "wins", margin: "" });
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
  const games = readScoreboard(json, slate);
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
  assert.equal(canRebuy({ balance: 0, inPlay: 0, rebuys: 0 }, true), true);
  assert.equal(canRebuy({ balance: 0, inPlay: 0, rebuys: 0 }, false), false, "the league has rebuys off");
  assert.equal(canRebuy({ balance: 0, inPlay: 100, rebuys: 0 }, true), false, "a bet still riding");
  assert.equal(canRebuy({ balance: 5, inPlay: 0, rebuys: 0 }, true), false);
  assert.equal(canRebuy({ balance: 0, inPlay: 0, rebuys: 1 }, true), false, "only one");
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

/* Slates beyond the first ---------------------------------------------- */

const slate = (key: string) => findSlate(key)!;

/** A bare ESPN event, enough for the reader. */
function event(o: { id?: string; date?: string; type?: number; week?: number; headline?: string; home?: string; away?: string }) {
  const team = (id: string, side: string) => ({ homeAway: side, score: "0", team: { id, abbreviation: `T${id}`, displayName: `Team ${id}`, logo: `https://espn.example/${id}.png` } });
  return {
    id: o.id ?? "1",
    date: o.date ?? "2026-12-20T18:00Z",
    season: { type: o.type ?? 2 },
    week: o.week ? { number: o.week } : undefined,
    competitions: [
      {
        notes: o.headline ? [{ headline: o.headline }] : [],
        competitors: [team(o.home ?? "2", "home"), team(o.away ?? "5", "away")],
        status: { type: { state: "pre" } },
      },
    ],
  };
}

test("every slate has a sport, dates in order and one way to read the feed", () => {
  for (const s of SLATES) {
    assert.ok(s.sport in SPORTS_FOR_TEST, `${s.key} names a sport`);
    assert.ok(s.from <= s.to, `${s.key} runs forward`);
    assert.ok(Boolean(s.feed) !== Boolean(s.daily), `${s.key} has a feed or a daily feed, not both`);
  }
  assert.equal(new Set(SLATES.map((s) => s.key)).size, SLATES.length, "keys are unique");
});

test("NFL weeks: regular season games only, by week, with the NFL logo set", () => {
  const nfl = slate("nfl-2026");
  const g = readEvent(event({ week: 15, home: "2", away: "99" }), nfl)!;
  assert.equal(g.round, "Week 15");
  // NFL team 2 is Buffalo; college team 2 is Auburn. Each comes from its own folder.
  assert.equal(g.home?.logo, "/covered/logos/nfl/2.png");
  assert.equal(readEvent(event({ home: "2" }), slate("cbb-2027"))?.home?.logo, "/covered/logos/2.png");
  assert.equal(g.away?.logo, "https://espn.example/99.png", "a team the set lacks falls back to ESPN");
  assert.equal(readEvent(event({ type: 3, headline: "AFC Wild Card Playoffs" }), nfl), null, "playoff games are the playoff slate's");
});

test("NFL playoffs: rounds named, the Pro Bowl left out", () => {
  const po = slate("nfl-playoffs-2026");
  assert.equal(readEvent(event({ type: 3, headline: "NFC Divisional Playoffs" }), po)?.round, "Divisional Round · NFC");
  assert.equal(readEvent(event({ type: 3, headline: "Pro Bowl Games NFC VS AFC" }), po), null);
  assert.equal(readEvent(event({ type: 2, week: 18 }), po), null);
  assert.equal(nflPlayoffRound("AFC Wild Card Playoffs"), "Wild Card · AFC");
  assert.equal(nflPlayoffRound("NFC Championship"), "Conference Championships · NFC");
  assert.equal(nflPlayoffRound("Super Bowl LXI"), "Super Bowl LXI");
});

test("college basketball: grouped by Eastern day, conference tournaments kept, logos local", () => {
  const cbb = slate("cbb-2027");
  // 03:00 UTC is still the evening before in the East.
  const late = readEvent(event({ date: "2026-12-16T03:00Z", home: "84" }), cbb)!;
  assert.equal(late.round, "Tue, Dec 15");
  assert.equal(late.home?.logo, "/covered/logos/84.png");
  const conf = readEvent(event({ date: "2027-03-12T23:00Z", headline: "T. Rowe Price ACC Tournament - Quarterfinal" }), cbb)!;
  assert.equal(conf.round, "Fri, Mar 12 · T. Rowe Price ACC Tournament Quarterfinal");
  assert.equal(readEvent(event({ type: 3, headline: "NCAA Men's Basketball Championship - East Region - 1st Round" }), cbb), null);
  assert.equal(dayLabel("2026-12-19T01:00:00.000Z"), "Fri, Dec 18");
});

test("the NCAA tournament: its own games, by round and region, and not the NIT", () => {
  const ncaa = slate("ncaa-2027");
  const h = "NCAA Men's Basketball Championship - Midwest Region - Sweet 16";
  assert.equal(readEvent(event({ type: 3, headline: h }), ncaa)?.round, "Sweet 16 · Midwest");
  assert.equal(readEvent(event({ type: 3, headline: "NIT - 1st Round" }), ncaa), null);
  assert.equal(tournamentRound("NCAA Men's Basketball Championship - West Region - First Four"), "First Four · West");
  assert.equal(tournamentRound("NCAA Men's Basketball Championship - South Region - Elite 8"), "Elite Eight · South");
  assert.equal(tournamentRound("NCAA Men's Basketball Championship - Final Four"), "Final Four");
  assert.equal(tournamentRound("NCAA Men's Basketball Championship - National Championship"), "National Championship");
});

test("a daily slate syncs yesterday to its window ahead, inside its dates, plus late days", () => {
  const cbb = slate("cbb-2027");
  // Tuesday Dec 15, noon Eastern.
  const now = Date.parse("2026-12-15T17:00:00Z");
  assert.deepEqual(syncDays(cbb, now), ["20261214", "20261215", "20261216", "20261217", "20261218"]);
  assert.deepEqual(syncDays(cbb, now, ["2026-12-01"])[0], "20261201", "an unfinished game's day is read again");
  // Late on the 15th in the East is already the 16th in UTC; still the 15th's games.
  assert.equal(syncDays(cbb, Date.parse("2026-12-16T03:30:00Z"))[1], "20261215");
  // Nothing before the slate starts, and the last days stop at its end.
  assert.deepEqual(syncDays(slate("ncaa-2027"), now), []);
  assert.deepEqual(syncDays(slate("nfl-2026"), Date.parse("2027-01-09T17:00:00Z")), ["20270108", "20270109", "20270110"]);
});

test("a quick sync reads only yesterday and today, plus late days", () => {
  const nfl = slate("nfl-2026");
  const now = Date.parse("2026-12-15T17:00:00Z");
  assert.deepEqual(syncDays(nfl, now, [], 0), ["20261214", "20261215"]);
  assert.deepEqual(syncDays(nfl, now, ["2026-12-10"], 0), ["20261210", "20261214", "20261215"]);
  assert.equal(syncDays(nfl, now).length, 10, "a full sync still reads the window ahead");
});

test("a long slate's board shows the days around now; a short one shows everything", () => {
  const now = Date.parse("2026-12-15T17:00:00Z");
  const cbb = slate("cbb-2027");
  assert.equal(onBoard(cbb, "2026-12-14T00:00:00Z", "post", now), true);
  assert.equal(onBoard(cbb, "2026-12-10T00:00:00Z", "post", now), false);
  assert.equal(onBoard(cbb, "2026-12-25T00:00:00Z", "pre", now), false);
  assert.equal(onBoard(cbb, "2026-12-10T00:00:00Z", "in", now), true, "a live game always shows");
  assert.equal(onBoard(slate("cfp-2026"), "2026-01-01T00:00:00Z", "post", now), true);
});

test("a league can be made for a slate until its last day", () => {
  const keys = (at: string) => openSlates(Date.parse(at)).map((s) => s.key);
  assert.deepEqual(keys("2026-12-15T17:00:00Z"), ["nfl-2026", "cbb-2027", "cfp-2026", "nfl-playoffs-2026", "ncaa-2027"]);
  assert.ok(!keys("2027-01-12T17:00:00Z").includes("nfl-2026"));
  assert.deepEqual(keys("2027-04-10T17:00:00Z"), []);
});

test("all 32 NFL teams have a logo of their own", async () => {
  const { NFL_LOGOS, nflLogo } = await import("./logos-nfl.ts");
  assert.equal(NFL_LOGOS.size, 32);
  for (const id of NFL_LOGOS) assert.ok(existsSync(new URL(`../../../public/covered/logos/nfl/${id}.png`, import.meta.url)), id);
  assert.equal(nflLogo("2"), "/covered/logos/nfl/2.png");
  assert.equal(nflLogo("252"), null, "a college id is not an NFL team");
});

// Badges ---------------------------------------------------------------

import { chipLeader, coverStreak, gameResults, leagueBadges, streakTier } from "./badges.ts";

test("flame chips start at 3, 5 and 10 covers", () => {
  assert.equal(streakTier(0), null);
  assert.equal(streakTier(2), null);
  assert.equal(streakTier(3), "warm");
  assert.equal(streakTier(4), "warm");
  assert.equal(streakTier(5), "hot");
  assert.equal(streakTier(9), "hot");
  assert.equal(streakTier(10), "fire");
  assert.equal(streakTier(31), "fire");
});

test("a game counts once in a streak, however many bets were on it", () => {
  const bets = [
    { gameId: "a", status: "won" as const },
    { gameId: "a", status: "won" as const },
    { gameId: "a", status: "won" as const },
    { gameId: "b", status: "won" as const },
  ];
  assert.deepEqual(gameResults(bets), ["won", "won"]);
  assert.equal(coverStreak(gameResults(bets)), 2);
});

test("both sides of one game is a loss, and a push or refund leaves a streak alone", () => {
  assert.deepEqual(
    gameResults([
      { gameId: "a", status: "won" },
      { gameId: "a", status: "lost" },
    ]),
    ["lost"],
  );
  assert.deepEqual(
    gameResults([
      { gameId: "a", status: "won" },
      { gameId: "a", status: "void" },
    ]),
    ["won"],
  );
  assert.equal(coverStreak(["won", "won", "push", "won", "void"]), 3);
  assert.equal(coverStreak(["won", "won", "lost"]), 0);
  assert.equal(coverStreak(["lost", "won", "won", "won"]), 3);
  assert.equal(coverStreak([]), 0);
});

test("the chip leader is alone in first and up on the season", () => {
  assert.equal(
    chipLeader([
      { userId: "a", rank: 1, profit: 200 },
      { userId: "b", rank: 2, profit: 50 },
    ]),
    "a",
  );
  // Tied at the top: nobody, until the tie breaks.
  assert.equal(
    chipLeader([
      { userId: "a", rank: 1, profit: 200 },
      { userId: "b", rank: 1, profit: 200 },
    ]),
    null,
  );
  // First, but not up: nobody.
  assert.equal(chipLeader([{ userId: "a", rank: 1, profit: 0 }]), null);
  assert.equal(chipLeader([]), null);
});

test("league badges give each player a streak, a tier and the crown", () => {
  const rows = [
    { userId: "a", rank: 1, profit: 300 },
    { userId: "b", rank: 2, profit: 100 },
  ];
  const settled = [
    ...["1", "2", "3", "4", "5"].map((g) => ({ userId: "b", gameId: g, status: "won" as const })),
    { userId: "a", gameId: "1", status: "lost" as const },
    { userId: "a", gameId: "2", status: "won" as const },
  ];
  const badges = leagueBadges(rows, settled);
  assert.deepEqual(badges.get("a"), { streak: 1, tier: null, leader: true });
  assert.deepEqual(badges.get("b"), { streak: 5, tier: "hot", leader: false });
});

// Win chance from the spread ----------------------------------------------

import { normalCdf, winChance } from "./chance.ts";

test("the normal curve is right at the points that matter", () => {
  assert.ok(Math.abs(normalCdf(0) - 0.5) < 1e-7);
  assert.ok(Math.abs(normalCdf(1) - 0.8413447) < 1e-6);
  assert.ok(Math.abs(normalCdf(-1.96) - 0.0249979) < 1e-6);
});

test("a pick'em is even and the minus side is the favourite", () => {
  assert.deepEqual(winChance(0, "nfl"), { home: 50, away: 50, favourite: null });
  const texas = winChance(-7.5, "cfb");
  assert.equal(texas.favourite, "home");
  assert.ok(texas.home > 65 && texas.home < 72, `got ${texas.home}`);
  assert.equal(texas.home + texas.away, 100);
  const road = winChance(1.5, "nfl");
  assert.equal(road.favourite, "away");
  assert.ok(road.away > 50 && road.away < 56);
});

test("bigger spreads mean bigger chances, the same either way round", () => {
  let last = 50;
  for (const line of [-1, -3, -7, -10, -14, -21]) {
    const c = winChance(line, "nfl").home;
    assert.ok(c > last, `${line}: ${c} after ${last}`);
    last = c;
    assert.equal(winChance(-line, "nfl").away, c);
  }
});

test("basketball spreads mean more than football ones, and chances stay between 1 and 99", () => {
  assert.ok(winChance(-7, "cbb").home > winChance(-7, "nfl").home);
  assert.equal(winChance(-60, "cbb").home, 99);
  assert.equal(winChance(60, "cbb").home, 1);
  assert.equal(winChance(-7, "unknown").home, winChance(-7, "nfl").home);
});

test("a game gets louder as kickoff nears, then closes", () => {
  const k = Date.parse("2027-01-01T20:00:00Z");
  assert.equal(lockStage(k, k - 3 * 24 * 3600_000), "calm");
  assert.equal(lockStage(k, k - SOON_MS - 1), "calm");
  assert.equal(lockStage(k, k - SOON_MS), "soon");
  assert.equal(lockStage(k, k - LAST_MS - 1), "soon");
  assert.equal(lockStage(k, k - LAST_MS), "last");
  assert.equal(lockStage(k, k - 1), "last");
  assert.equal(lockStage(k, k), "closed", "closed at kickoff itself");
  assert.equal(lockStage(k, k + 60_000), "closed");
  assert.equal(lockStage(NaN, k), "closed", "a bad kickoff never reads as open");
});
