import { iconSrc } from "@/lib/transmog/blizzard";

/**
 * An item's icon, edged in its quality colour the way the game does. With no
 * icon (Blizzard had none, or it has not loaded) it is an empty square.
 */
const QUALITY: Record<string, string> = {
  POOR: "#9d9d9d",
  COMMON: "#b8b8b8",
  UNCOMMON: "#1eff00",
  RARE: "#0070dd",
  EPIC: "#a335ee",
  LEGENDARY: "#ff8000",
  ARTIFACT: "#e6cc80",
  HEIRLOOM: "#00ccff",
};

export function ItemIcon({ src, quality, size = 40 }: { src?: string; quality?: string; size?: number }) {
  const edge = (quality && QUALITY[quality]) || "var(--line)";
  return (
    <span
      className="block shrink-0 overflow-hidden rounded-lg bg-raised"
      style={{ width: size, height: size, boxShadow: `inset 0 0 0 2px ${edge}` }}
    >
      {iconSrc(src) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={iconSrc(src)} alt="" width={size} height={size} loading="lazy" className="h-full w-full rounded-lg p-[2px]" />
      ) : null}
    </span>
  );
}
