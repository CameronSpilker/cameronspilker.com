import { isRegion } from "@/lib/transmog/data";
import { fail, handle, json, realmList } from "@/lib/transmog/server/api";

/** Realm names for the lookup form's suggestions. */
export async function GET(req: Request) {
  const region = new URL(req.url).searchParams.get("region");
  if (!isRegion(region)) return fail("bad_request");
  return handle(async () => json({ realms: await realmList(region) }, 86_400));
}
