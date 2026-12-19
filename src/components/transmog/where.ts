import type { Source } from "@/lib/transmog/blizzard";
import { transmog as copy } from "@/content/transmog";

/** A punch list line for an item's source. Shared by the page and the saved image. */
export function whereText(source: Source | undefined): string {
  if (!source) return copy.list.loading;
  if (source.kind === "drop") return copy.list.drop(source.boss, source.instance, source.more);
  if (source.kind === "auction") return copy.list.auction;
  return copy.list.unknown;
}
