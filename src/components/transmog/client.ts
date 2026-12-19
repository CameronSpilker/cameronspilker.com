import type { Region, SlotKey } from "@/lib/transmog/data";
import type { FoundItem, ItemDetail } from "@/lib/transmog/blizzard";
import type { CharacterResult, SetWithIcons, WithIcon } from "@/lib/transmog/server/api";
import type { ItemModel } from "@/lib/transmog/model";

export type { CharacterResult, SetWithIcons, ItemModel };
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

const models = new Map<string, Promise<ItemModel>>();

export const api = {
  character: (region: Region, name: string, surname: string) =>
    get<{ character: CharacterResult }>("character", { region, name, surname }).then((b) => b.character),
  catalog: (region: Region, slot: SlotKey, classId: number, level: number, kind: string) =>
    once(`c:${region}:${slot}:${classId}:${level}:${kind}`, () =>
      get<{ items: Found[] }>("catalog", { region, slot, class: classId, level, kind }).then((b) => b.items),
    ),
  sets: (region: Region) => once(`s:${region}`, () => get<{ sets: SetWithIcons[] }>("sets", { region }).then((b) => b.sets)),
  /** What the 3D viewer draws for each item, asked for once per item per visit. */
  models: async (region: Region, ids: number[]): Promise<Record<number, ItemModel>> => {
    const want = [...new Set(ids)].filter((id) => !models.has(`${region}:${id}`));
    for (let i = 0; i < want.length; i += 20) {
      const part = want.slice(i, i + 20);
      const p = get<{ items: Record<number, ItemModel> }>("models", { region, items: part.join(",") }).then((b) => b.items);
      for (const id of part) {
        const one = p.then((all) => all[id] ?? { display: null });
        models.set(`${region}:${id}`, one);
        one.catch(() => models.delete(`${region}:${id}`));
      }
    }
    const pairs = await Promise.all(ids.map(async (id) => [id, await models.get(`${region}:${id}`)!] as const));
    return Object.fromEntries(pairs);
  },
  /** One item and where it comes from, asked for once per item per visit (the punch list and an opened look share it). */
  item: (region: Region, id: number) => once(`i:${region}:${id}`, () => get<{ item: Detail }>("item", { region, id }).then((b) => b.item)),
};
