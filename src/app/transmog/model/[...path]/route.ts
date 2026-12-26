import { MODEL_HOST, modelCache, modelPath } from "@/lib/transmog/model";

/**
 * Wowhead's model viewer and its WoW Forever data, passed through from this
 * site because Wowhead's file host does not let other sites' pages read them.
 * Only paths under `modelviewer/classicplus/` are fetched (`modelPath`), so
 * this is never a general proxy, and the CDN keeps each file so Wowhead is
 * asked once.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const path = modelPath((await ctx.params).path);
  if (!path) return new Response(null, { status: 400 });

  const res = await fetch(`${MODEL_HOST}/${path}`, { headers: { accept: "*/*" }, cache: "no-store", signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res) return new Response(null, { status: 502 });
  if (!res.ok || !res.body) {
    // A missing file is common (an item with no model); let the CDN remember that for a day.
    const missing = res.status === 404;
    return new Response(null, { status: missing ? 404 : 502, headers: { "cache-control": missing ? "public, s-maxage=86400" : "no-store" } });
  }
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "application/octet-stream",
      "cache-control": modelCache(path),
      "x-content-type-options": "nosniff",
    },
  });
}
