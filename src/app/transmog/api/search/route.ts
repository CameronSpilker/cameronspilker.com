import { classById, isRegion, isSlotKey } from "@/lib/transmog/data";
import { positiveInt, searchText } from "@/lib/transmog/query";
import { fail, handle, json, searchItems } from "@/lib/transmog/server/api";

/** Items a class could wear in one slot, up to a level, optionally by name. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const slot = q.get("slot");
  const classId = positiveInt(q.get("class"), 99);
  const level = positiveInt(q.get("level"), 200);
  const page = positiveInt(q.get("page"), 50) ?? 1;
  if (!isRegion(region) || !isSlotKey(slot) || !classId || !classById(classId) || !level) return fail("bad_request");
  return handle(async () => json(await searchItems(region, classId, slot, level, searchText(q.get("q")), page), 3600));
}
