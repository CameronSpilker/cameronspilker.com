import { handle, json, why } from "@/lib/transmog/server/api";

/** TEMPORARY: read only Blizzard data for a few fixed items, to find why they have no model. Removed after. */
const IDS = new Set(["10823", "275042", "271746", "271753", "2916"]);

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") ?? "";
  const what = q.get("what") ?? "item";
  return handle(async () => {
    if (what === "appearance") {
      const a = q.get("a") ?? "";
      if (!/^\d{1,7}$/.test(a)) return json({ error: "bad" }, 0, 400);
      return json(await why(`/data/wow/item-appearance/${a}`, new URLSearchParams()), 0);
    }
    if (!IDS.has(id)) return json({ error: "bad" }, 0, 400);
    if (what === "search") return json(await why("/data/wow/search/item", new URLSearchParams({ id })), 0);
    if (what === "media") return json(await why(`/data/wow/media/item/${id}`, new URLSearchParams()), 0);
    return json(await why(`/data/wow/item/${id}`, new URLSearchParams()), 0);
  });
}
