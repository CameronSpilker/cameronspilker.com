import type { Team } from "@/lib/covered/types";
import { localLogo } from "@/lib/covered/logos";

/** A team's logo: this site's copy, then ESPN's, then its abbreviation. */
export function TeamLogo({ team, size = 40 }: { team: (Pick<Team, "logo" | "abbr" | "color"> & { id?: string }) | null; size?: number }) {
  const src = localLogo(team?.id) ?? team?.logo;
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
