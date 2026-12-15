import { covered as copy } from "@/content/covered";
import { chips, coverRule, formatLine } from "@/lib/covered/lines";
import type { Game } from "@/lib/covered/types";
import { Chip } from "./ChipMark";
import { TeamLogo } from "./TeamLogo";

/**
 * A finished bet slip on the landing page, so the rules are shown rather than
 * explained. It uses the next real game with a line when there is one.
 */
export function SlipPreview({ game }: { game?: Game | null }) {
  const stake = 100;
  const pick = game?.home && game.homeLine !== null ? { team: game.home, line: game.homeLine } : null;
  const team = pick?.team ?? { short: "Your team", abbr: "", logo: null, color: "1f6feb" };
  const line = pick?.line ?? -3.5;
  const rule = coverRule(team.short, line);
  const s = copy.slip;
  return (
    <div className="cv-panel relative mx-auto w-full max-w-sm rotate-[1.5deg] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.5)]" aria-hidden="true">
      <p className="cv-label">{s.title}</p>
      <div className="cv-side mt-3 flex items-center gap-3 p-3" style={{ ["--team" as string]: team.color ? `#${team.color}` : undefined }}>
        <TeamLogo team={team} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{team.short}</p>
          <p className="text-xs text-[var(--cv-dim)]">{rule.win}</p>
        </div>
        <span className="cv-num text-xl font-bold">{formatLine(line)}</span>
      </div>
      <div className="mt-4 flex items-baseline justify-between">
        <span className="text-sm text-[var(--cv-dim)]">{s.stake}</span>
        <span className="cv-num text-2xl font-bold">
          <Chip /> {chips(stake)}
        </span>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-[var(--cv-line)]">
        <div className="h-full w-1/4 rounded-full bg-[var(--cv-accent)]" />
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-[var(--cv-dim)]">{s.ifWin}</dt>
          <dd className="cv-num cv-up font-bold">{chips(stake * 2)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--cv-dim)]">{s.ifLose}</dt>
          <dd className="cv-num cv-down font-bold">{chips(stake)}</dd>
        </div>
      </dl>
    </div>
  );
}
