import { historyUrl, readPrices } from "@/lib/enchants/prices";

/**
 * One auction house's prices for the enchant finder's formulas, from Umbral Market.
 * Its answer is several megabytes, so this keeps only the formulas. Nothing is
 * stored: the CDN holds the answer for a day, then sends it once more while it
 * asks for a new one.
 */
export async function GET(_: Request, { params }: { params: Promise<{ region: string; realm: string; faction: string }> }) {
  const { region, realm, faction } = await params;
  const url = historyUrl(region, realm, faction);
  if (!url) return new Response(null, { status: 404 });
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "enchant-finder" },
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
    });
    const prices = res.ok ? readPrices(await res.json()) : null;
    if (prices) {
      return Response.json(prices, {
        headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400" },
      });
    }
    console.error(`enchant prices: ${url} answered ${res.status}`);
  } catch (error) {
    console.error(`enchant prices: ${url} failed`, error);
  }
  // The page falls back to the prices typed into it.
  return Response.json({ error: "unavailable" }, { status: 502, headers: { "cache-control": "no-store" } });
}
