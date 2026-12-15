import { syncSlate } from "@/lib/covered/server/sync";
import { SLATES } from "@/lib/covered/slates";

/**
 * The daily backstop for settling bets, called by Vercel Cron with
 * CRON_SECRET. Pages already sync once a minute while people use them.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  const results = [];
  for (const slate of SLATES) results.push({ slate: slate.key, ...(await syncSlate(slate.key)) });
  return Response.json({ results });
}
