import { isRegion } from "@/lib/transmog/data";
import { characterSlug } from "@/lib/transmog/query";
import { fail, handle, json, lookUpCharacter } from "@/lib/transmog/server/api";

/** A Forever character's public profile, by name and surname: who they are and what they look like now. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const region = q.get("region");
  const slug = characterSlug(q.get("name") ?? "", q.get("surname") ?? "");
  if (!isRegion(region) || !slug) return fail("bad_request");
  return handle(async () => {
    const character = await lookUpCharacter(region, slug);
    return character ? json({ character }, 300) : fail("not_found", 404);
  });
}
