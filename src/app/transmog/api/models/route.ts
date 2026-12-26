import { isRegion } from "@/lib/transmog/data";
import { positiveInt } from "@/lib/transmog/query";
import { fail, handle, json, modelsFor } from "@/lib/transmog/server/api";

/** What the 3D viewer draws for up to 20 items: `?region=us&items=1,2,3`. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const ids = (q.get("items") ?? "").split(",").map((v) => positiveInt(v));
  if (!isRegion(region) || ids.length === 0 || ids.length > 20 || ids.some((id) => !id)) return fail("bad_request");
  return handle(async () => json({ items: await modelsFor(region, ids as number[]) }, 86_400));
}
