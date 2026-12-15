/**
 * Covered's two records, both append only. Server only.
 *
 * covered.ledger gets one row for every chip that moves, written in the same
 * transaction as the balance change, so the two can never disagree:
 * a member's balance is the sum of their ledger rows. covered.admin_log keeps
 * every line or score set by hand, with what it replaced.
 */
import type postgres from "postgres";

export type LedgerKind = "join" | "rebuy" | "stake" | "take_back" | "payout";

type Tx = postgres.Sql | postgres.TransactionSql;

/**
 * A plain JSON value, through a round trip so dates and numeric strings come
 * out as JSON would write them. Passed with tx.json, not as text cast to
 * jsonb: postgres.js would encode the text a second time.
 */
const json = (v: unknown) => JSON.parse(JSON.stringify(v ?? null)) as postgres.JSONValue;

/**
 * Writes one ledger row. Call it after the balance has changed, inside the
 * same transaction: it reads the new balance for balance_after.
 */
export async function record(
  tx: Tx,
  entry: {
    leagueId: string;
    userId: string;
    kind: LedgerKind;
    amount: number;
    betId?: string;
    gameId?: string;
    detail?: Record<string, unknown>;
  },
): Promise<void> {
  await tx`
    insert into covered.ledger (league_id, user_id, kind, amount, balance_after, bet_id, game_id, detail)
    values (
      ${entry.leagueId}, ${entry.userId}, ${entry.kind}, ${entry.amount},
      (select balance from covered.members where league_id = ${entry.leagueId} and user_id = ${entry.userId}),
      ${entry.betId ?? null}, ${entry.gameId ?? null}, ${tx.json(json(entry.detail ?? {}))}
    )`;
}

export type AdminAction = "set_line" | "clear_line" | "set_result" | "void" | "clear_result";

export async function logAdmin(
  tx: Tx,
  entry: { userId: string; email: string; gameId: string; action: AdminAction; before: unknown; after: unknown },
): Promise<void> {
  await tx`
    insert into covered.admin_log (user_id, email, game_id, action, before, after)
    values (${entry.userId}, ${entry.email}, ${entry.gameId}, ${entry.action},
            ${tx.json(json(entry.before))}, ${tx.json(json(entry.after))})`;
}
