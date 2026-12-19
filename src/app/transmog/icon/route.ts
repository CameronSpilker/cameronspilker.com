import { isIconUrl } from "@/lib/transmog/blizzard";

const YEAR = 31_536_000;

/**
 * An item icon, fetched from Blizzard's icon host and then kept by the CDN for
 * a year. Blizzard's media guide asks sites to serve copies rather than link
 * to its servers. Only icon URLs on that host pass `isIconUrl`, so this fetches
 * nothing else.
 */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("u");
  if (!isIconUrl(url)) return new Response(null, { status: 400 });
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: YEAR } }).catch(() => null);
  const type = res?.headers.get("content-type") ?? "";
  if (!res?.ok || !type.startsWith("image/")) return new Response(null, { status: 404 });
  return new Response(await res.arrayBuffer(), {
    headers: { "content-type": type, "cache-control": `public, max-age=${YEAR}, immutable` },
  });
}
