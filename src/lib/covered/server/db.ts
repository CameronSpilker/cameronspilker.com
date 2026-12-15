/**
 * Covered's database connection. Server only.
 *
 * Same DATABASE_URL as the gift list (Supabase's transaction pooler, so no
 * prepared statements), its own small pool, and every table in the `covered`
 * schema.
 */
import postgres from "postgres";

export class NotConfigured extends Error {}

const globalForDb = globalThis as unknown as { coveredSql?: postgres.Sql };

export function db(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new NotConfigured("DATABASE_URL is not set");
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
  if (!process.env.DATABASE_URL) gaps.push("DATABASE_URL");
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
