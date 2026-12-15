import { currentUser } from "@/lib/covered/server/auth";
import { isAdminEmail } from "@/lib/covered/server/db";
import { ledgerEntries } from "@/lib/covered/server/report";
import { parseFilter, toCsv } from "@/lib/covered/report";

export const dynamic = "force-dynamic";

/** The most entries one download holds. */
const LIMIT = 50_000;

/**
 * The ledger as CSV, for the people in COVERED_ADMINS, with the same filters
 * as the report page. Anyone else gets a 404, so the address says nothing.
 */
export async function GET(req: Request) {
  const user = await currentUser().catch(() => null);
  if (!user || !isAdminEmail(user.email)) return new Response("Not found", { status: 404 });
  const f = parseFilter(Object.fromEntries(new URL(req.url).searchParams));
  const rows = await ledgerEntries(f, LIMIT);
  const csv = toCsv(
    ["id", "at", "league_code", "league", "player", "username", "kind", "amount", "balance_after", "bet_id", "game_id", "game", "side", "line", "stake", "result", "away_score", "home_score", "backfilled"],
    rows.map((e) => [
      e.id,
      e.at,
      e.leagueCode,
      e.leagueName,
      e.name,
      e.username,
      e.kind,
      e.amount,
      e.balanceAfter,
      e.betId,
      e.gameId,
      e.matchup,
      e.detail.side,
      e.detail.line,
      e.detail.stake,
      e.detail.result,
      e.detail.awayScore,
      e.detail.homeScore,
      e.detail.backfilled === true ? "yes" : "",
    ]),
  );
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="covered-ledger-${f.league ?? "all"}-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}
