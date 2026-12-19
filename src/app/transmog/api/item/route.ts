import { isRegion } from "@/lib/transmog/data";
import { positiveInt } from "@/lib/transmog/query";
import { fail, handle, itemDetail, json } from "@/lib/transmog/server/api";

/** One item, with where it comes from when Blizzard says. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const id = positiveInt(q.get("id"));
  if (!isRegion(region) || !id) return fail("bad_request");
  return handle(async () => {
    const item = await itemDetail(region, id);
    return item ? json({ item }, 86_400) : fail("not_found", 404);
  });
}
