import { handle, json, why } from "@/lib/transmog/server/api";

/** TEMPORARY: read only Blizzard data for a few fixed items, to find why they have no model. Removed after. */
const ASKS: Record<string, [string, string]> = {
  "forever-item": ["/data/wow/item/10823", "static-forever-us"],
  "era-item": ["/data/wow/item/10823", "static-classic1x-us"],
  "classic-item": ["/data/wow/item/10823", "static-classic-us"],
  "era-search": ["/data/wow/search/item?id=10823", "static-classic1x-us"],
  "look-sword": ["/data/wow/item-appearance/160191", "static-forever-us"],
  "look-helm": ["/data/wow/item-appearance/159043", "static-forever-us"],
  equipment: ["/profile/wow/character/loud-shaxx/equipment", "profile-forever-us"],
};

export async function GET(req: Request) {
  const ask = ASKS[new URL(req.url).searchParams.get("ask") ?? ""];
  if (!ask) return json({ error: "bad" }, 0, 400);
  return handle(async () => {
    const [path, ns] = ask;
    return json(await why(path, ns), 0);
  });
}
