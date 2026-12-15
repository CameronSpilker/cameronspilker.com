/**
 * The pure half of sign in: reading what Google sends back, and keeping a
 * redirect inside Covered. Tested in covered.test.ts.
 */

/** Only paths inside Covered, so a crafted link cannot bounce someone elsewhere. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/covered") || next.startsWith("//") || next.includes("\\")) return "/covered/home";
  return next;
}

export type GoogleIdentity = { sub: string; email: string; name: string };

/** The claims of an ID token received directly from Google, checked. */
export function readIdToken(idToken: string | undefined, clientId: string, now = Date.now()): GoogleIdentity | null {
  if (!idToken || !clientId) return null;
  const parts = idToken.split(".");
  if (parts.length !== 3) return null;
  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  const audOk = claims.aud === clientId;
  const expOk = typeof claims.exp === "number" && claims.exp * 1000 > now;
  const verified = claims.email_verified === true || claims.email_verified === "true";
  if (!issOk || !audOk || !expOk || !verified) return null;
  if (typeof claims.sub !== "string" || typeof claims.email !== "string") return null;
  const name = typeof claims.name === "string" && claims.name.trim() ? claims.name.trim() : claims.email.split("@")[0];
  return { sub: claims.sub, email: claims.email, name: name.slice(0, 40) };
}

