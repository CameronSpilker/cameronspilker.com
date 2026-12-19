import { handle, json, why } from "@/lib/transmog/server/api";

/** TEMPORARY: read only Blizzard data for one item, to find its display id. Removed after. */
const ASKS: [string, string][] = [
  ["/data/wow/item-appearance/46275", "static-forever-us"],
  ["/data/wow/item-appearance/46275", "static-classic-us"],
  ["/data/wow/item-appearance/46275", "static-us"],
  ["/data/wow/item/10823", "static-us"],
  ["/data/wow/item/7922", "static-forever-us"],
];

export async function GET() {
  return handle(async () => json(await Promise.all(ASKS.map(async ([p, ns]) => ({ p, ns, ...(await why(p, ns)) }))), 0));
}
