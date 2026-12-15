import { NextResponse } from "next/server";
import { OAUTH_COOKIE, googleAuthUrl, newToken, safeNext } from "@/lib/covered/server/auth";
import { setupGaps } from "@/lib/covered/server/db";

/** Starts Google sign in. `?next=` is where to land after, inside /covered. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (setupGaps().length) return NextResponse.redirect(new URL("/covered", url.origin));
  const state = newToken(18);
  const verifier = newToken(48);
  const next = safeNext(url.searchParams.get("next"));
  const res = NextResponse.redirect(googleAuthUrl(url.origin, state, verifier));
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, next }), {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/covered/auth",
    maxAge: 600,
  });
  return res;
}
