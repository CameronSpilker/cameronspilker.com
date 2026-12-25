import { isRegion } from "@/lib/transmog/data";
import { armorSets, fail, handle, json, STALE } from "@/lib/transmog/server/api";

/** Classic's armor sets and their pieces. The page picks the ones a character can wear. */
export const maxDuration = 120;

export async function GET(req: Request) {
  const region = new URL(req.url).searchParams.get("region");
  if (!isRegion(region)) return fail("bad_request");
  return handle(async () => json(await armorSets(region), 3600, 200, STALE));
}
