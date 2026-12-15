import type { Team } from "@/lib/covered/types";

/**
 * A team's logo as the feed reader chose it (this site's copy for a college,
 * ESPN's for a pro team), then its abbreviation. It never looks the id up
 * again: NFL and college ids overlap, so an id alone can name the wrong team.
 */
export function TeamLogo({ team, size = 40 }: { team: (Pick<Team, "logo" | "abbr" | "color"> & { id?: string }) | null; size?: number }) {
  const src = team?.logo;
  if (src) {
    return (
      // Logos and photos are already small; next/image would only add a hop.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 object-contain"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="cv-num grid shrink-0 place-items-center rounded-full text-xs font-bold"
      style={{ width: size, height: size, backgroundColor: team?.color ? `#${team.color}` : "var(--cv-line)" }}
    >
      {team?.abbr || "?"}
    </span>
  );
}
