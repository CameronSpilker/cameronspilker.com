import { iconSrc } from "@/lib/transmog/blizzard";
import { QUALITY_COLORS } from "@/lib/transmog/data";

/**
 * An item's icon, edged in its quality colour the way the game does. With no
 * icon (Blizzard had none, or it has not loaded) it is an empty dark well.
 */
export function ItemIcon({ src, quality, size = 40 }: { src?: string; quality?: string; size?: number | string }) {
  const edge = (quality && quality !== "COMMON" && QUALITY_COLORS[quality]) || "#3a3022";
  return (
    <span
      className="block shrink-0 overflow-hidden rounded-[3px] bg-[var(--tm-well)]"
      style={{ width: size, height: size, boxShadow: `0 0 0 1px #000, inset 0 0 0 2px ${edge}` }}
    >
      {iconSrc(src) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={iconSrc(src)} alt="" loading="lazy" className="h-full w-full rounded-[3px] p-[2px]" />
      ) : null}
    </span>
  );
}

/** An item's name in its quality colour. */
export function qualityColor(quality: string | undefined): string {
  return (quality && QUALITY_COLORS[quality]) || "var(--tm-text)";
}
