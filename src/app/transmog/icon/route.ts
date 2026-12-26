import { iconImage } from "@/lib/transmog/server/api";

const YEAR = 31_536_000;

/**
 * An item icon, served from this site: Blizzard's media guide asks sites to
 * keep copies rather than link to its servers. The first request fetches it
 * from Blizzard's icon host and stores it (`iconImage`); after that it comes
 * from the database, and the CDN keeps it for a year.
 */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("u") ?? "";
  const icon = await iconImage(url);
  if (!icon) return new Response(null, { status: url ? 404 : 400 });
  return new Response(Buffer.from(icon.bytes), {
    headers: { "content-type": icon.type, "cache-control": `public, max-age=${YEAR}, immutable` },
  });
}
