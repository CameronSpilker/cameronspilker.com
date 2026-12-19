import type { Region, SlotKey } from "@/lib/transmog/data";
import type { FoundItem, ItemDetail } from "@/lib/transmog/blizzard";
import type { CharacterResult, SetWithIcons, WithIcon } from "@/lib/transmog/server/api";

export type { CharacterResult, SetWithIcons };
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

/** Catalogs and sets are the same for everyone and change rarely, so each is asked for once per visit. */
const memo = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = memo.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load();
    memo.set(key, p);
    p.catch(() => memo.delete(key));
  }
  return p;
}

export const api = {
  character: (region: Region, name: string, surname: string) =>
    get<{ character: CharacterResult }>("character", { region, name, surname }).then((b) => b.character),
  catalog: (region: Region, slot: SlotKey, classId: number, level: number, kind: string) =>
    once(`c:${region}:${slot}:${classId}:${level}:${kind}`, () =>
      get<{ items: Found[] }>("catalog", { region, slot, class: classId, level, kind }).then((b) => b.items),
    ),
  sets: (region: Region) => once(`s:${region}`, () => get<{ sets: SetWithIcons[] }>("sets", { region }).then((b) => b.sets)),
  item: (region: Region, id: number) => get<{ item: Detail }>("item", { region, id }).then((b) => b.item),
};
