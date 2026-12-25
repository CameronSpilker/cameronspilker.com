import { isRegion, isSlotKey } from "@/lib/transmog/data";
import { catalog, fail, handle, json, STALE } from "@/lib/transmog/server/api";

/**
 * Every item of one kind that can go in a slot (all plate helms, say), at
 * every level. The page filters and groups them itself. `kind` must be one
 * `kindFor` knows for the slot. Neither class nor level is asked for, so
 * everyone shares one cached answer.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const slot = q.get("slot");
  const kind = q.get("kind") ?? "";
  if (!isRegion(region) || !isSlotKey(slot) || !/^[a-z0-9]{1,8}$/.test(kind)) return fail("bad_request");
  return handle(async () => {
    const found = await catalog(region, slot, kind);
    return found ? json(found, 3600, 200, STALE) : fail("bad_request");
  });
}
