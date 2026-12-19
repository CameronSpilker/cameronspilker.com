import { isRegion } from "@/lib/transmog/data";
import { positiveInt } from "@/lib/transmog/query";
import { displayFor, fail, handle, json } from "@/lib/transmog/server/api";

/** The display id the 3D viewer draws for an appearance. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const appearance = positiveInt(q.get("appearance"));
  if (!isRegion(region) || !appearance) return fail("bad_request");
  return handle(async () => {
    const display = await displayFor(region, appearance);
    return display ? json({ display }, 86_400) : fail("not_found", 404);
  });
}
