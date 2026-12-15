import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { OAUTH_COOKIE, SESSION_COOKIE, exchangeCode, safeNext, startSession } from "@/lib/covered/server/auth";
import { isAdminEmail } from "@/lib/covered/server/db";
import { createUser, findUserIdByGoogle, leagueByInvite, touchEmail } from "@/lib/covered/server/store";

/**
 * Google sends people back here. Someone new only gets an account if they
 * came from a working invite link (or are an admin): anyone can see the
 * landing page, but signing in alone does not get you in.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/covered?error=${reason}`, url.origin));
    res.cookies.delete({ name: OAUTH_COOKIE, path: "/covered/auth" });
    return res;
  };

  const jar = await cookies();
  let saved: { state?: string; verifier?: string; next?: string } = {};
  try {
    saved = JSON.parse(jar.get(OAUTH_COOKIE)?.value ?? "{}");
  } catch {
    saved = {};
  }
  const code = url.searchParams.get("code");
  if (!code || !saved.state || !saved.verifier || url.searchParams.get("state") !== saved.state) return fail("signin");

  const who = await exchangeCode(url.origin, code, saved.verifier).catch(() => null);
  if (!who) return fail("signin");

  const next = safeNext(saved.next);
  let userId = await findUserIdByGoogle(who.sub);
  if (userId) {
    await touchEmail(userId, who.email);
  } else {
    const invite = /^\/covered\/join\/([a-z0-9]+)$/.exec(next)?.[1];
    const invited = invite ? Boolean(await leagueByInvite(invite)) : false;
    if (!invited && !isAdminEmail(who.email)) return fail("invite");
    userId = await createUser(who.sub, who.email, who.name);
  }

  const session = await startSession(userId);
  const res = NextResponse.redirect(new URL(next, url.origin));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/covered/auth" });
  res.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/covered",
    expires: session.expires,
  });
  return res;
}
