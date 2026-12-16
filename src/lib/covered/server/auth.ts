/**
 * Sign in with Google, and the session that follows. Server only.
 *
 * The flow is OpenID Connect's authorization code flow with PKCE and a state
 * check. The ID token comes straight from Google's token endpoint over TLS, in
 * exchange for a code and our client secret, which is what lets us read its
 * claims without checking a signature (OpenID Connect Core, 3.1.3.7). The
 * claims are still checked: issuer, audience, expiry and a verified email.
 *
 * No passwords. The session is a random token in an http only cookie; the
 * database keeps only its SHA-256, the same way the gift list keeps edit keys.
 */
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "./db.ts";
import { localLogo } from "../logos.ts";
import { readIdToken, type GoogleIdentity } from "../oidc.ts";

export { safeNext } from "../oidc.ts";

export const SESSION_COOKIE = "covered_session";
export const OAUTH_COOKIE = "covered_oauth";
const SESSION_DAYS = 60;

export type User = {
  id: string;
  email: string;
  displayName: string;
  username: string | null;
  favTeamId: string | null;
  favTeamName: string | null;
  favTeamLogo: string | null;
  favTeamColor: string | null;
  avatarAt: string | null;
  /** When they finished or skipped the first sign in tour; null until then. */
  touredAt: string | null;
};

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function googleAuthUrl(origin: string, state: string, verifier: string): string {
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: `${origin}/covered/auth/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeCode(origin: string, code: string, verifier: string): Promise<GoogleIdentity | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: `${origin}/covered/auth/callback`,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { id_token?: string };
  return readIdToken(body.id_token, process.env.GOOGLE_CLIENT_ID ?? "");
}

export async function startSession(userId: string): Promise<{ token: string; expires: Date }> {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db()`insert into covered.sessions (token_hash, user_id, expires_at) values (${hashToken(token)}, ${userId}, ${expires})`;
  return { token, expires };
}

export async function endSession(token: string): Promise<void> {
  await db()`delete from covered.sessions where token_hash = ${hashToken(token)}`;
}

type UserRow = {
  id: string;
  email: string;
  display_name: string;
  username: string | null;
  fav_team_id: string | null;
  fav_team_name: string | null;
  fav_team_logo: string | null;
  fav_team_color: string | null;
  avatar_at: Date | null;
  toured_at?: Date | null;
};

export function toUser(r: UserRow): User {
  return {
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    username: r.username,
    favTeamId: r.fav_team_id,
    favTeamName: r.fav_team_name,
    favTeamLogo: localLogo(r.fav_team_id) ?? r.fav_team_logo,
    favTeamColor: r.fav_team_color,
    avatarAt: r.avatar_at ? r.avatar_at.toISOString() : null,
    touredAt: r.toured_at ? r.toured_at.toISOString() : null,
  };
}

/** The signed in person for this request, or null. Read once per request. */
export const currentUser = cache(async (): Promise<User | null> => {
  if (!process.env.COVERED_DATABASE_URL) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await db()<UserRow[]>`
    select u.id, u.email, u.display_name, u.username, u.fav_team_id, u.fav_team_name,
           u.fav_team_logo, u.fav_team_color, u.avatar_at, u.toured_at
    from covered.sessions s join covered.users u on u.id = s.user_id
    where s.token_hash = ${hashToken(token)} and s.expires_at > now()`;
  return rows[0] ? toUser(rows[0]) : null;
});
