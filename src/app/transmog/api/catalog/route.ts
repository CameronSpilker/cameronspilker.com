import { classById, isRegion, isSlotKey } from "@/lib/transmog/data";
import { positiveInt } from "@/lib/transmog/query";
import { catalog, fail, handle, json } from "@/lib/transmog/server/api";

/**
 * Every item of one kind a class could put in a slot (all plate helms, say),
 * at every level. The page filters and groups them itself. `kind` must be one
 * `kindsFor` offers this class at this level.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const slot = q.get("slot");
  const classId = positiveInt(q.get("class"), 99);
  const level = positiveInt(q.get("level"), 200);
  const kind = q.get("kind") ?? "";
  if (!isRegion(region) || !isSlotKey(slot) || !classId || !classById(classId) || !level || !/^[a-z0-9]{1,8}$/.test(kind)) {
    return fail("bad_request");
  }
  return handle(async () => {
    const found = await catalog(region, classId, slot, level, kind);
    return found ? json(found, 3600) : fail("bad_request");
  });
}
