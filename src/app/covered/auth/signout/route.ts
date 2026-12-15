import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, endSession } from "@/lib/covered/server/auth";

/** A form post, so a link someone else sends cannot sign you out. */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await endSession(token).catch(() => {});
  const res = NextResponse.redirect(new URL("/covered", url.origin), 303);
  res.cookies.delete({ name: SESSION_COOKIE, path: "/covered" });
  return res;
}
