import type { Team } from "@/lib/covered/types";

/** A team's logo from ESPN, or its abbreviation when there is none. */
export function TeamLogo({ team, size = 40 }: { team: Pick<Team, "logo" | "abbr" | "color"> | null; size?: number }) {
  if (team?.logo) {
    return (
      // Logos and photos are already small; next/image would only add a hop.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={team.logo}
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
