import { covered as copy } from "@/content/covered";
import { chips, coverRule, formatLine } from "@/lib/covered/lines";
import type { Game } from "@/lib/covered/types";
import { ChipStack } from "./Chips";
import { TeamLogo } from "./TeamLogo";
import { teamHex } from "./BetStub";
import { Check, Cross } from "./Icons";

/**
 * A finished bet slip on the landing page, so the rules are shown rather than
 * explained. It uses the next real game with a line when there is one.
 */
export function SlipPreview({ game, stake = 200, tilt = true }: { game?: Game | null; stake?: number; tilt?: boolean }) {
  const pick = game?.home && game.homeLine !== null ? { team: game.home, line: game.homeLine } : null;
  const team = pick?.team ?? { short: "Your team", abbr: "", logo: null, color: "1f5fbf" };
  const line = pick?.line ?? -3.5;
  const rule = coverRule(team.short, line);
  const s = copy.slip;
  return (
    <div className={`cv-panel relative mx-auto w-full max-w-sm p-5 shadow-[0_6px_0_rgba(0,0,0,0.3)] ${tilt ? "rotate-[1.5deg]" : ""}`} aria-hidden="true">
      <p className="cv-label">{s.title}</p>
      <div className="cv-side mt-3 flex items-center gap-3 p-3" data-picked="true" style={{ ["--team" as string]: teamHex(team) }}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white">
          <TeamLogo team={team} size={30} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="cv-wide truncate uppercase">{team.short}</p>
          <p className="truncate text-xs opacity-80">{rule.win}</p>
        </div>
        <span className="cv-wide text-xl">{formatLine(line)}</span>
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <p className="cv-label">{s.stake}</p>
          <p className="cv-wide text-5xl leading-none">{chips(stake)}</p>
        </div>
        <ChipStack amount={stake} startingChips={1000} scale={1.1} labels className="text-[var(--cv-dim)]" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border-2 border-[var(--cv-loss-solid)] p-2.5">
          <p className="cv-label text-[var(--cv-loss)]">
            <Cross size={11} /> {s.miss}
          </p>
          <p className="cv-wide cv-down text-2xl">−{chips(stake)}</p>
        </div>
        <div className="rounded-xl border-2 border-[var(--cv-win-solid)] p-2.5">
          <p className="cv-label text-[var(--cv-win)]">
            <Check size={11} /> {s.cover}
          </p>
          <p className="cv-wide cv-up text-2xl">+{chips(stake)}</p>
        </div>
      </div>
    </div>
  );
}
