/**
 * Covered's database connection. Server only.
 *
 * COVERED_DATABASE_URL points at Covered's own Supabase project, kept apart
 * from the gift list's on purpose: there is no fallback to DATABASE_URL. It
 * is the transaction pooler, so no prepared statements, and every table is in
 * the `covered` schema.
 */
import postgres from "postgres";

export class NotConfigured extends Error {}

const globalForDb = globalThis as unknown as { coveredSql?: postgres.Sql };

export function db(): postgres.Sql {
  const url = process.env.COVERED_DATABASE_URL;
  if (!url) throw new NotConfigured("COVERED_DATABASE_URL is not set");
  globalForDb.coveredSql ??= postgres(url, {
    prepare: false,
    max: 4,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
    types: { numeric: { to: 1700, from: [1700], serialize: (v: number) => String(v), parse: (v: string) => Number(v) } },
  });
  return globalForDb.coveredSql;
}

/** Everything Covered needs to run: the database and a Google sign in client. */
export function setupGaps(): string[] {
  const gaps: string[] = [];
  if (!process.env.COVERED_DATABASE_URL) gaps.push("COVERED_DATABASE_URL");
  if (!process.env.GOOGLE_CLIENT_ID) gaps.push("GOOGLE_CLIENT_ID");
  if (!process.env.GOOGLE_CLIENT_SECRET) gaps.push("GOOGLE_CLIENT_SECRET");
  return gaps;
}

/** People who may sign up without an invite and use the admin page. */
export function isAdminEmail(email: string): boolean {
  return (process.env.COVERED_ADMINS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}
