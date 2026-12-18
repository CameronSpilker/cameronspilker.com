import { isRegion } from "@/lib/transmog/data";
import { characterName, isRealmSlug, realmSlug } from "@/lib/transmog/query";
import { fail, handle, json, lookUpCharacter } from "@/lib/transmog/server/api";

/** A character's public profile: who they are and what they look like now. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const realm = realmSlug(q.get("realm") ?? "");
  const name = characterName(q.get("name") ?? "");
  if (!isRegion(region) || !isRealmSlug(realm) || !name) return fail("bad_request");
  return handle(async () => {
    const character = await lookUpCharacter(region, realm, name);
    return character ? json({ character }, 300) : fail("not_found", 404);
  });
}
