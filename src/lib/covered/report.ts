/**
 * The admin report's rules, free of the database: reading its filters from
 * the query string, and writing the ledger out as CSV. The queries are in
 * server/report.ts.
 */

export const LEDGER_KINDS = ["join", "rebuy", "added", "stake", "take_back", "payout"] as const;
export type LedgerKind = (typeof LEDGER_KINDS)[number];

export type ReportFilter = {
  /** A league's page code, or null for every league. */
  league: string | null;
  /** Eastern days, YYYY-MM-DD, both ends included. */
  from: string | null;
  to: string | null;
  kind: LedgerKind | null;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function day(v: string | undefined): string | null {
  if (!v || !DAY.test(v)) return null;
  // Reject 2026-02-31 and the like, which Postgres would refuse.
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null;
}

/** Anything unknown or malformed is dropped rather than refused, so a bad link still shows a report. */
export function parseFilter(q: Record<string, string | string[] | undefined>): ReportFilter {
  const one = (k: string) => {
    const v = q[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const league = one("league");
  const kind = one("kind");
  let from = day(one("from"));
  let to = day(one("to"));
  if (from && to && from > to) [from, to] = [to, from];
  return {
    league: league && /^[A-Za-z0-9]{4,16}$/.test(league) ? league : null,
    from,
    to,
    kind: (LEDGER_KINDS as readonly string[]).includes(kind ?? "") ? (kind as LedgerKind) : null,
  };
}

/** The filter back as a query string, leaving out what is unset, with one value changed. */
export function filterQuery(f: ReportFilter, change: Partial<ReportFilter> = {}): string {
  const merged = { ...f, ...change };
  const p = new URLSearchParams();
  for (const k of ["league", "from", "to", "kind"] as const) if (merged[k]) p.set(k, merged[k]!);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** One CSV field: quoted when it holds a comma, quote or line break, and never read as a formula. */
export function csvField(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  // A spreadsheet runs a cell that starts with one of these. Numbers keep their sign.
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n";
}

/** Win rate on bets that were decided, as a whole percent, or null before any were. */
export function winRate(won: number, lost: number): number | null {
  return won + lost === 0 ? null : Math.round((100 * won) / (won + lost));
}
