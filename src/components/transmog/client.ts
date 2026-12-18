import type { Region, SlotKey } from "@/lib/transmog/data";
import type { FoundItem, ItemDetail } from "@/lib/transmog/blizzard";
import type { CharacterResult, WithIcon } from "@/lib/transmog/server/api";

export type { CharacterResult };
export type Found = WithIcon<FoundItem>;
export type Detail = WithIcon<ItemDetail>;

export class ApiError extends Error {}

async function get<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`/transmog/api/${path}?${qs}`);
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !body) throw new ApiError(body?.error ?? "other");
  return body;
}

export const api = {
  character: (region: Region, realm: string, name: string) =>
    get<{ character: CharacterResult }>("character", { region, realm, name }).then((b) => b.character),
  search: (region: Region, slot: SlotKey, classId: number, level: number, q: string, page: number) =>
    get<{ items: Found[]; more: boolean }>("search", { region, slot, class: classId, level, q, page }),
  item: (region: Region, id: number) => get<{ item: Detail }>("item", { region, id }).then((b) => b.item),
  realms: (region: Region) => get<{ realms: { name: string; slug: string }[] }>("realms", { region }).then((b) => b.realms),
};
